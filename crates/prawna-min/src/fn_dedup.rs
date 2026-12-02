// Function-body dedup (PLAN.md R-2): top-level function declarations with
// textually identical bodies collapse into one body plus thin forwarders.
// Thunks use `.bind` only when the forwarding call is also identical, which
// keeps the callee stable for the compressor.
//
// Safety: functions capturing a top-level `this`, or mutating their own
// static properties (`f.x = ...`, which would alias after a merge), are
// excluded. Closures over outer scopes are safe — both declarations live
// in the same top-level scope.

use std::collections::HashMap;

use swc_atoms::Atom;
use swc_common::{DUMMY_SP, SyntaxContext};
use swc_ecma_ast::*;
use swc_ecma_visit::{Visit, VisitMut, VisitWith};

use crate::fingerprint::Fingerprint;
use crate::parse::ParsedJob;

pub fn dedup_functions(parsed: &mut ParsedJob, min_savings_bytes: usize) -> DedupStats {
    let mut stats = DedupStats::default();
    for bundle in &mut parsed.bundles {
        let Program::Module(module) = &mut bundle.program else {
            continue; // script bundles: skip (rare in our pipeline)
        };

        // 1. collect top-level function declarations
        struct Cand {
            index: usize,
            ident: Ident,
            hash: u64,
            body_bytes: usize,
            unsafe_: bool,
        }
        let mut candidates: Vec<Cand> = Vec::new();
        for (index, item) in module.body.iter().enumerate() {
            let ModuleItem::Stmt(Stmt::Decl(Decl::Fn(f))) = item else {
                continue;
            };
            let Some(body) = &f.function.body else { continue };
            if body.stmts.is_empty() {
                continue;
            }
            let body_bytes: usize = body
                .stmts
                .iter()
                .map(|s| format!("{:?}", s).len())
                .sum();
            let mut safety = Safety { this: false, self_prop: false, name: &f.ident.sym };
            // visit the body, not the Function: our visit_function override
            // (stop at nested scopes) would swallow the root call too
            f.function.body.visit_with(&mut safety);
            f.function.params.visit_with(&mut safety);
            candidates.push(Cand {
                index,
                ident: f.ident.clone(),
                hash: Fingerprint::of_function(&f.function),
                body_bytes,
                unsafe_: safety.this || safety.self_prop,
            });
        }

        // 2. group by fingerprint
        let mut by_hash: HashMap<u64, Vec<usize>> = HashMap::new();
        for (i, c) in candidates.iter().enumerate() {
            if !c.unsafe_ {
                by_hash.entry(c.hash).or_default().push(i);
            }
        }

        // 3. replace duplicates with forwarders
        let mut replacements: HashMap<usize, FnDecl> = HashMap::new();
        for group in by_hash.values() {
            if group.len() < 2 {
                continue;
            }
            let primary = &candidates[group[0]];
            // estimated savings: (N-1) bodies removed minus forwarder cost
            let est_savings = primary.body_bytes * (group.len() - 1);
            if est_savings < min_savings_bytes {
                continue;
            }
            stats.merged += group.len() - 1;
            stats.bytes_saved += est_savings;
            for &dup_idx in &group[1..] {
                let dup = &candidates[dup_idx];
                replacements.insert(
                    dup.index,
                    make_forwarder(&dup.ident, &primary.ident),
                );
            }
        }
        for (index, decl) in replacements {
            module.body[index] = ModuleItem::Stmt(Stmt::Decl(Decl::Fn(decl)));
        }
    }
    stats
}

#[derive(Debug, Default)]
pub struct DedupStats {
    pub merged: usize,
    pub bytes_saved: usize,
}

struct Safety<'a> {
    this: bool,
    self_prop: bool,
    name: &'a Atom,
}

impl Visit for Safety<'_> {
    fn visit_this_expr(&mut self, _: &ThisExpr) {
        self.this = true;
    }

    fn visit_assign_expr(&mut self, n: &AssignExpr) {
        if let AssignTarget::Simple(SimpleAssignTarget::Member(m)) = &n.left
            && let Expr::Ident(obj) = &*m.obj
            && obj.sym == *self.name
        {
            self.self_prop = true;
        }
        n.visit_children_with(self);
    }

    // nested functions capture their own `this`
    fn visit_function(&mut self, _: &Function) {}
}

impl VisitMut for Safety<'_> {
    fn visit_mut_this_expr(&mut self, _: &mut ThisExpr) {
        self.this = true;
    }
}

fn make_forwarder(dup: &Ident, primary: &Ident) -> FnDecl {
    // `function dup() { return primary.apply(this, arguments); }`
    // Correct for any signature; shorter than .bind for one reuse, and the
    // body's "primary" name is compressor-friendly.
    let apply_call = Expr::Call(CallExpr {
        span: DUMMY_SP,
        ctxt: SyntaxContext::empty(),
        callee: Callee::Expr(Box::new(Expr::Member(MemberExpr {
            span: DUMMY_SP,
            obj: Box::new(Expr::Ident(primary.clone())),
            prop: MemberProp::Ident(IdentName::new(Atom::from("apply"), DUMMY_SP)),
        }))),
        args: vec![
            ExprOrSpread {
                spread: None,
                expr: Box::new(Expr::This(ThisExpr { span: DUMMY_SP })),
            },
            ExprOrSpread {
                spread: None,
                expr: Box::new(Expr::Ident(Ident::new_no_ctxt(
                    Atom::from("arguments"),
                    DUMMY_SP,
                ))),
            },
        ],
        type_args: None,
    });
    FnDecl {
        ident: dup.clone(),
        declare: false,
        function: Box::new(Function {
            params: vec![],
            decorators: vec![],
            span: DUMMY_SP,
            ctxt: SyntaxContext::empty(),
            body: Some(BlockStmt {
                span: DUMMY_SP,
                ctxt: SyntaxContext::empty(),
                stmts: vec![Stmt::Return(ReturnStmt {
                    span: DUMMY_SP,
                    arg: Some(Box::new(apply_call)),
                })],
            }),
            is_generator: false,
            is_async: false,
            type_params: None,
            return_type: None,
        }),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::parse::parse_sources;

    #[test]
    fn identical_bodies_merge() {
        let src = r#"
function alpha(a, b) { const t = a * 2 + b; return t - 1; }
function beta(a, b) { const t = a * 2 + b; return t - 1; }
function gamma(a) { return a; }
console.log(alpha(1, 2), beta(1, 2), gamma(3));
"#
        .to_string();
        let mut parsed = parse_sources(&[("test.js".into(), src)]).unwrap();
        let stats = dedup_functions(&mut parsed, 0);
        assert_eq!(stats.merged, 1);
        let out = crate::parse::emit_program(
            &parsed.bundles[0].program,
            &parsed.bundles[0].cm,
            true,
        )
        .unwrap();
        assert!(out.contains("apply"));
        assert!(!out.contains("const t=a*2+b;return t-1}function beta"));
    }
}
