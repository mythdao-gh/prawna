// Hoisting passes (PLAN.md R-2):
//
// 1. Inferred-pure call hoisting: calls to known-pure builtins (pure
//    namespace functions like `JSON.stringify`, and pure prototype methods
//    like `"a,b".split(",")`) with all-literal args are top-level effects —
//    they cannot throw for the shapes we accept. Repeated identical calls
//    hoist to one bundle-top const.
//
// 2. Static property-read hoisting: repeated `K.prop` reads on a top-level
//    const object literal with no methods/computed keys and no rebinding of
//    `K` anywhere hoist to one const. The object is captured by the hoist
//    (the plan's accepted lifetime increase).
//
// Both passes gate on a net byte estimate and rewrite to fresh private
// idents (`Ident::new_private`), never flattened strings.

use std::collections::{HashMap, HashSet};

use swc_atoms::Atom;
use swc_common::{DUMMY_SP, SyntaxContext};
use swc_ecma_ast::*;
use swc_ecma_visit::{Visit, VisitMut, VisitMutWith, VisitWith};

use crate::fingerprint::Fingerprint;
use crate::parse::{ParsedJob, insert_stmt_at_preamble};

#[derive(Debug, Default)]
pub struct HoistStats {
    pub pure_calls_hoisted: usize,
    pub prop_reads_hoisted: usize,
    pub bytes_saved: usize,
}

// -- known-pure surfaces -------------------------------------------------

const PURE_NAMESPACES: &[(&str, &[&str])] = &[
    (
        "Math",
        &[
            "abs", "acos", "acosh", "asin", "asinh", "atan", "atan2", "atanh", "cbrt", "ceil",
            "clz32", "cos", "cosh", "exp", "expm1", "floor", "fround", "hypot", "imul", "log",
            "log10", "log1p", "log2", "max", "min", "pow", "round", "sign", "sin", "sinh", "sqrt",
            "tan", "tanh", "trunc",
        ],
    ),
    ("JSON", &["stringify", "parse"]),
    ("String", &["fromCharCode", "fromCodePoint", "raw"]),
    (
        "Number",
        &[
            "isFinite",
            "isInteger",
            "isNaN",
            "isSafeInteger",
            "parseFloat",
            "parseInt",
        ],
    ),
    (
        "Object",
        &[
            "keys",
            "values",
            "entries",
            "fromEntries",
            "freeze",
            "assign",
            "create",
        ],
    ),
    ("Array", &["isArray", "of", "from"]),
];

const PURE_METHODS: &[&str] = &[
    "toString",
    "toUpperCase",
    "toLowerCase",
    "trim",
    "trimStart",
    "trimEnd",
    "split",
    "join",
    "slice",
    "concat",
    "indexOf",
    "lastIndexOf",
    "includes",
    "startsWith",
    "endsWith",
    "repeat",
    "padStart",
    "padEnd",
    "charAt",
    "charCodeAt",
    "codePointAt",
    "replace",
    "replaceAll",
    "map",
    "filter",
    "reduce",
    "flat",
    "flatMap",
    "at",
    "valueOf",
    "toFixed",
    "toPrecision",
];

fn is_litish(expr: &Expr) -> bool {
    match expr {
        Expr::Lit(_) => true,
        Expr::Tpl(t) => t.exprs.iter().all(|e| is_litish(e)),
        Expr::Array(a) => a.elems.iter().all(|e| {
            e.as_ref()
                .is_some_and(|e| e.spread.is_none() && is_litish(&e.expr))
        }),
        Expr::Object(o) => o.props.iter().all(|p| match p {
            PropOrSpread::Prop(p) => match &**p {
                Prop::KeyValue(kv) => {
                    !matches!(kv.key, PropName::Computed(_)) && is_litish(&kv.value)
                }
                Prop::Shorthand(_) => false,
                _ => false,
            },
            PropOrSpread::Spread(_) => false,
        }),
        Expr::Unary(u) => {
            matches!(
                u.op,
                UnaryOp::Minus | UnaryOp::Plus | UnaryOp::Bang | UnaryOp::TypeOf
            ) && is_litish(&u.arg)
        }
        Expr::Paren(p) => is_litish(&p.expr),
        _ => false,
    }
}

/// Call shape classification for the pure-call pass.
enum PureCall {
    /// `NS.m(lit...)` with NS in PURE_NAMESPACES
    Namespace,
    /// `lit.m(lit...)` with m in PURE_METHODS
    Method,
}

fn classify_pure_call(call: &CallExpr) -> Option<PureCall> {
    if call
        .args
        .iter()
        .any(|a| a.spread.is_some() || !is_litish(&a.expr))
    {
        return None;
    }
    let Callee::Expr(callee) = &call.callee else {
        return None;
    };
    let Expr::Member(member) = &**callee else {
        return None;
    };
    let MemberProp::Ident(method) = &member.prop else {
        return None;
    };

    if let Expr::Ident(ns) = &*member.obj
        && PURE_NAMESPACES.iter().any(|(name, methods)| {
            *name == ns.sym.as_ref() && methods.contains(&method.sym.as_ref())
        })
    {
        return Some(PureCall::Namespace);
    }
    if is_litish(&member.obj) && PURE_METHODS.contains(&method.sym.as_ref()) {
        return Some(PureCall::Method);
    }
    None
}

// -- bundle helpers --------------------------------------------------------

fn used_idents(program: &Program) -> HashSet<Atom> {
    struct V {
        names: HashSet<Atom>,
    }
    impl Visit for V {
        fn visit_ident(&mut self, n: &Ident) {
            self.names.insert(n.sym.clone());
        }
        fn visit_ident_name(&mut self, n: &IdentName) {
            self.names.insert(n.sym.clone());
        }
    }
    let mut v = V {
        names: HashSet::new(),
    };
    program.visit_with(&mut v);
    v.names
}

fn alloc_ident(used: &mut HashSet<Atom>, prefix: &str) -> Ident {
    let mut i = 0u32;
    loop {
        let atom = Atom::from(format!("{prefix}{i}"));
        i += 1;
        if used.insert(atom.clone()) {
            return Ident::new_private(atom, DUMMY_SP);
        }
    }
}

fn make_const(decls: Vec<VarDeclarator>) -> Stmt {
    Stmt::Decl(Decl::Var(Box::new(VarDecl {
        span: DUMMY_SP,
        ctxt: SyntaxContext::empty(),
        kind: VarDeclKind::Const,
        declare: false,
        decls,
    })))
}

// -- pass 1: pure call hoisting -------------------------------------------

pub fn hoist_pure_calls(parsed: &mut ParsedJob, min_savings_bytes: usize) -> HoistStats {
    let mut stats = HoistStats::default();
    for bundle in &mut parsed.bundles {
        // collect identical pure-call fingerprints
        struct Collector {
            found: HashMap<u64, (CallExpr, usize)>, // hash -> (example, count)
        }
        impl Visit for Collector {
            fn visit_call_expr(&mut self, n: &CallExpr) {
                if classify_pure_call(n).is_some() {
                    let hash = Fingerprint::of_expr(&Expr::Call(n.clone()));
                    self.found
                        .entry(hash)
                        .and_modify(|(_, count)| *count += 1)
                        .or_insert_with(|| (n.clone(), 1));
                }
                n.visit_children_with(self);
            }
            // do not hoist out of nested scopes' top (we hoist to bundle top,
            // so nested occurrences are fine to visit, but skip $lit-marked)
            fn visit_function(&mut self, n: &Function) {
                n.visit_children_with(self);
            }
        }
        let mut collector = Collector {
            found: HashMap::new(),
        };
        bundle.program.visit_with(&mut collector);

        let mut used = used_idents(&bundle.program);
        let mut rewrites: HashMap<u64, Ident> = HashMap::new();
        let mut decls: Vec<VarDeclarator> = Vec::new();
        for (hash, (example, count)) in &collector.found {
            if *count < 2 {
                continue;
            }
            let call_bytes = format!("{:?}", example).len() / 4; // debug repr overstates; scale down
            let hoist_cost = call_bytes + 8; // `const _hN=` plus name reuse
            let savings = call_bytes * (count - 1);
            if savings < hoist_cost + min_savings_bytes {
                continue;
            }
            let ident = alloc_ident(&mut used, "_h");
            decls.push(VarDeclarator {
                span: DUMMY_SP,
                name: Pat::Ident(BindingIdent::from(ident.clone())),
                init: Some(Box::new(Expr::Call(example.clone()))),
                definite: false,
            });
            rewrites.insert(*hash, ident);
            stats.pure_calls_hoisted += 1;
            stats.bytes_saved += savings.saturating_sub(hoist_cost);
        }
        if decls.is_empty() {
            continue;
        }

        struct Replacer<'a> {
            rewrites: &'a HashMap<u64, Ident>,
            skip_var_init: bool,
        }
        impl VisitMut for Replacer<'_> {
            fn visit_mut_expr(&mut self, n: &mut Expr) {
                if let Expr::Call(call) = n
                    && classify_pure_call(call).is_some()
                {
                    let hash = Fingerprint::of_expr(n);
                    if let Some(ident) = self.rewrites.get(&hash) {
                        *n = Expr::Ident(ident.clone());
                        return;
                    }
                }
                n.visit_mut_children_with(self);
            }
            // the injected const inits hold the canonical copy of each
            // hoisted call; rewriting them would produce `_h0 = _h0`
            fn visit_mut_var_declarator(&mut self, n: &mut VarDeclarator) {
                if self.skip_var_init
                    && let Pat::Ident(b) = &n.name
                    && b.id.sym.starts_with("_h")
                {
                    self.skip_var_init = false;
                    return; // do not descend into this init
                }
                n.visit_mut_children_with(self);
            }
        }
        // rewrite uses first (before the const exists), then inject the
        // const with pristine inits
        bundle.program.visit_mut_with(&mut Replacer {
            rewrites: &rewrites,
            skip_var_init: false,
        });
        insert_stmt_at_preamble(&mut bundle.program, make_const(decls));
    }
    stats
}

// -- pass 2: static property-read hoisting ---------------------------------
//
// TDZ safety: the hoist const is inserted immediately after the statement
// declaring the base object. A read is eligible only when it cannot execute
// before that point: reads nested inside a function/class body are always
// eligible (any call that works in the original runs after the base's
// declaration), and top-level reads only when their statement is strictly
// after the declaration statement. Bases with an earlier top-level read are
// skipped for that property.

struct BaseObject {
    decl_index: usize,
}

pub fn hoist_static_props(parsed: &mut ParsedJob, min_savings_bytes: usize) -> HoistStats {
    let mut stats = HoistStats::default();
    for bundle in &mut parsed.bundles {
        let Program::Module(module) = &bundle.program else {
            continue;
        };

        // find top-level const object literals: `const K = { a: 1, ... }`
        let mut const_objects: HashMap<Atom, BaseObject> = HashMap::new();
        for (index, item) in module.body.iter().enumerate() {
            let ModuleItem::Stmt(Stmt::Decl(Decl::Var(var))) = item else {
                continue;
            };
            if var.kind != VarDeclKind::Const {
                continue;
            }
            for decl in &var.decls {
                let Pat::Ident(binding) = &decl.name else {
                    continue;
                };
                let Some(init) = &decl.init else { continue };
                let Expr::Object(obj) = &**init else { continue };
                let plain = obj.props.iter().all(|p| match p {
                    PropOrSpread::Prop(p) => match &**p {
                        Prop::KeyValue(kv) => {
                            !matches!(kv.key, PropName::Computed(_))
                                && !matches!(
                                    &*kv.value,
                                    Expr::Fn(_) | Expr::Arrow(_) | Expr::Class(_)
                                )
                        }
                        _ => false,
                    },
                    PropOrSpread::Spread(_) => false,
                });
                if plain {
                    const_objects.insert(binding.id.sym.clone(), BaseObject { decl_index: index });
                }
            }
        }
        if const_objects.is_empty() {
            continue;
        }

        // bail on any rebinding of those names anywhere
        struct RebindCheck<'a> {
            names: &'a HashMap<Atom, BaseObject>,
            rebound: bool,
        }
        impl Visit for RebindCheck<'_> {
            fn visit_assign_expr(&mut self, n: &AssignExpr) {
                if let AssignTarget::Simple(SimpleAssignTarget::Ident(i)) = &n.left
                    && self.names.contains_key(&i.id.sym)
                {
                    self.rebound = true;
                }
                n.visit_children_with(self);
            }
        }
        let mut check = RebindCheck {
            names: &const_objects,
            rebound: false,
        };
        bundle.program.visit_with(&mut check);
        if check.rebound {
            continue;
        }

        // count `K.prop` reads, tracking TDZ safety per site
        #[derive(Default)]
        struct Reads {
            nested: usize,
            top_level_indices: Vec<usize>,
        }
        struct PropCollector<'a> {
            names: &'a HashMap<Atom, BaseObject>,
            counts: HashMap<(Atom, Atom), Reads>,
            fn_depth: usize,
            stmt_index: usize,
        }
        impl Visit for PropCollector<'_> {
            fn visit_module_item(&mut self, n: &ModuleItem) {
                n.visit_children_with(self);
                self.stmt_index += 1;
            }
            fn visit_function(&mut self, n: &Function) {
                self.fn_depth += 1;
                n.visit_children_with(self);
                self.fn_depth -= 1;
            }
            fn visit_arrow_expr(&mut self, n: &ArrowExpr) {
                self.fn_depth += 1;
                n.visit_children_with(self);
                self.fn_depth -= 1;
            }
            fn visit_member_expr(&mut self, n: &MemberExpr) {
                if let (Expr::Ident(obj), MemberProp::Ident(prop)) = (&*n.obj, &n.prop)
                    && self.names.contains_key(&obj.sym)
                {
                    let reads = self
                        .counts
                        .entry((obj.sym.clone(), prop.sym.clone()))
                        .or_default();
                    if self.fn_depth > 0 {
                        reads.nested += 1;
                    } else {
                        reads.top_level_indices.push(self.stmt_index);
                    }
                }
                n.visit_children_with(self);
            }
        }
        let mut collector = PropCollector {
            names: &const_objects,
            counts: HashMap::new(),
            fn_depth: 0,
            stmt_index: 0,
        };
        bundle.program.visit_with(&mut collector);

        let mut used = used_idents(&bundle.program);
        // per base: (insert position, decls, rewrites)
        let mut per_base: HashMap<Atom, (usize, Vec<VarDeclarator>, Vec<((Atom, Atom), Ident)>)> =
            HashMap::new();
        for ((obj, prop), reads) in &collector.counts {
            let base = &const_objects[obj];
            // a top-level read at or before the declaration would execute
            // before the hoist const initializes
            let earliest_safe = base.decl_index + 1;
            if reads.top_level_indices.iter().any(|&i| i < earliest_safe) {
                continue;
            }
            let count = reads.nested + reads.top_level_indices.len();
            if count < 3 {
                continue;
            }
            let read_bytes = obj.len() + prop.len() + 1;
            let savings = read_bytes * (count - 1);
            let hoist_cost = read_bytes + 8;
            if savings < hoist_cost + min_savings_bytes {
                continue;
            }
            let ident = alloc_ident(&mut used, "_p");
            let init = Expr::Member(MemberExpr {
                span: DUMMY_SP,
                obj: Box::new(Expr::Ident(Ident::new_no_ctxt(obj.clone(), DUMMY_SP))),
                prop: MemberProp::Ident(IdentName::new(prop.clone(), DUMMY_SP)),
            });
            let entry = per_base
                .entry(obj.clone())
                .or_insert_with(|| (base.decl_index + 1, Vec::new(), Vec::new()));
            entry.1.push(VarDeclarator {
                span: DUMMY_SP,
                name: Pat::Ident(BindingIdent::from(ident.clone())),
                init: Some(Box::new(init)),
                definite: false,
            });
            entry.2.push(((obj.clone(), prop.clone()), ident));
            stats.prop_reads_hoisted += 1;
            stats.bytes_saved += savings.saturating_sub(hoist_cost);
        }
        if per_base.is_empty() {
            continue;
        }

        let mut all_rewrites: HashMap<(Atom, Atom), Ident> = HashMap::new();
        // insert each base's consts right after its declaration, in reverse
        // document order so positions stay valid
        let mut insertions: Vec<(usize, Vec<VarDeclarator>)> = Vec::new();
        for (_, (position, decls, rewrites)) in per_base {
            insertions.push((position, decls));
            for (key, ident) in rewrites {
                all_rewrites.insert(key, ident);
            }
        }
        insertions.sort_by(|a, b| b.0.cmp(&a.0));

        // rewrite uses first (before the consts exist), then insert
        struct PropReplacer<'a> {
            names: &'a HashMap<(Atom, Atom), Ident>,
        }
        impl VisitMut for PropReplacer<'_> {
            fn visit_mut_expr(&mut self, n: &mut Expr) {
                if let Expr::Member(m) = n
                    && let (Expr::Ident(obj), MemberProp::Ident(prop)) = (&*m.obj, &m.prop)
                    && let Some(ident) = self.names.get(&(obj.sym.clone(), prop.sym.clone()))
                {
                    *n = Expr::Ident(ident.clone());
                    return;
                }
                n.visit_mut_children_with(self);
            }
        }
        bundle.program.visit_mut_with(&mut PropReplacer {
            names: &all_rewrites,
        });

        let Program::Module(module) = &mut bundle.program else {
            continue;
        };
        for (position, decls) in insertions {
            module
                .body
                .insert(position, ModuleItem::Stmt(make_const(decls)));
        }
    }
    stats
}
