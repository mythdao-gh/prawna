// Property rewrite, derived from pobf's rewrite.rs (portal-hot, same
// author). See NOTICE.md. Minification variant: bundle-scoped properties
// become deterministic hoisted string constants (never random Symbols);
// retained properties are not hoisted.

use std::collections::{HashMap, HashSet};

use swc_atoms::{Atom, Wtf8Atom};
use swc_common::{DUMMY_SP, Spanned, SyntaxContext};
use swc_ecma_ast::{
    AssignPat, BindingIdent, ClassDecl, ClassExpr, ClassMember, ClassMethod, ClassProp,
    ComputedPropName, Decl, Expr, Ident, IdentName, Key, KeyValuePatProp, KeyValueProp, Lit,
    MemberExpr, MemberProp, MethodProp, ObjectPatProp, Pat, PrivateMethod, PrivateName,
    PrivateProp, Program, Prop, PropName, Stmt, Str, SuperProp, SuperPropExpr, VarDecl,
    VarDeclKind, VarDeclarator,
};
use swc_ecma_visit::{Visit, VisitMut, VisitMutWith, VisitWith};

use crate::classify::{Classified, PropertyPlan};
use crate::collect::{BundleId, ClassId};
use crate::keys;
use crate::parse::{ParsedJob, insert_stmt_at_preamble};

pub fn rewrite_programs(parsed: &mut ParsedJob, classified: &Classified) {
    for (index, bundle) in parsed.bundles.iter_mut().enumerate() {
        let mut rewriter = Rewriter::new(classified, BundleId(index));
        rewriter.prepare(&bundle.program);
        bundle.program.visit_mut_with(&mut rewriter);
        rewriter.inject(&mut bundle.program);
    }
}

struct Rewriter<'a> {
    classified: &'a Classified,
    bundle: BundleId,
    class_stack: Vec<ClassId>,
    hoists: HashMap<Atom, Hoist>,
    extra_lits: HashMap<Atom, Hoist>,
    lit_idents: HashMap<Atom, Ident>,
    used_idents: HashSet<Atom>,
}

#[derive(Clone)]
struct Hoist {
    ident: Ident,
    init: Atom, // the string the hoisted const holds
}

impl<'a> Rewriter<'a> {
    fn new(classified: &'a Classified, bundle: BundleId) -> Self {
        Self {
            classified,
            bundle,
            class_stack: Vec::new(),
            hoists: HashMap::new(),
            extra_lits: HashMap::new(),
            lit_idents: HashMap::new(),
            used_idents: HashSet::new(),
        }
    }

    fn prepare(&mut self, program: &Program) {
        let mut used = UsedIdents {
            names: HashSet::new(),
        };
        program.visit_with(&mut used);
        self.used_idents = used.names;

        let mut needed: Vec<(Atom, Atom)> = self
            .classified
            .plan
            .iter()
            .filter_map(|(name, plan)| {
                if !self
                    .classified
                    .usage
                    .get(name)
                    .is_some_and(|bundles| bundles.contains(&self.bundle))
                {
                    return None;
                }
                match plan {
                    PropertyPlan::Private { .. } | PropertyPlan::Retain => None,
                    PropertyPlan::ShortIdent { bundle, short } if *bundle == self.bundle => {
                        Some((name.clone(), short.clone()))
                    }
                    // Minify rewrites directly to the short name (no hoist)
                    PropertyPlan::ShortIdent { .. } | PropertyPlan::Minify { .. } => None,
                }
            })
            .collect();
        needed.sort_by(|a, b| a.0.cmp(&b.0));
        for (name, init) in needed {
            let ident = self.alloc_hoist_ident();
            self.hoists.insert(name, Hoist { ident, init });
        }

        // $lit("...") strings get hoisted consts, reusing an existing hoist
        // for the same string when one exists
        let mut lits = LitStrings {
            strings: HashSet::new(),
        };
        program.visit_with(&mut lits);
        let mut strings: Vec<Atom> = lits.strings.into_iter().collect();
        strings.sort();
        for string in strings {
            if let Some(ident) = self.ident_for_str(&string) {
                self.lit_idents.insert(string, ident);
            } else {
                let ident = self.alloc_hoist_ident();
                self.lit_idents.insert(string.clone(), ident.clone());
                self.extra_lits.insert(
                    string.clone(),
                    Hoist {
                        ident,
                        init: string,
                    },
                );
            }
        }
    }

    fn ident_for_str(&self, string: &Atom) -> Option<Ident> {
        self.hoists
            .values()
            .chain(self.extra_lits.values())
            .find_map(|hoist| {
                if hoist.init == *string {
                    Some(hoist.ident.clone())
                } else {
                    None
                }
            })
    }

    fn alloc_hoist_ident(&mut self) -> Ident {
        let mut i = 0u32;
        loop {
            let atom = Atom::from(format!("_s{}_{i}", self.bundle.0));
            i += 1;
            if self.used_idents.insert(atom.clone()) {
                return Ident::new_private(atom, DUMMY_SP);
            }
        }
    }

    fn inject(&mut self, program: &mut Program) {
        if self.hoists.is_empty() && self.extra_lits.is_empty() {
            return;
        }
        let mut pairs: Vec<(Atom, Hoist)> = self
            .hoists
            .iter()
            .chain(self.extra_lits.iter())
            .map(|(name, hoist)| (name.clone(), hoist.clone()))
            .collect();
        pairs.sort_by(|a, b| a.0.cmp(&b.0));
        let decls: Vec<VarDeclarator> = pairs
            .into_iter()
            .map(|(_, hoist)| VarDeclarator {
                span: DUMMY_SP,
                name: Pat::Ident(BindingIdent::from(hoist.ident)),
                init: Some(Box::new(Expr::Lit(Lit::Str(str_lit(&hoist.init))))),
                definite: false,
            })
            .collect();
        let stmt = Stmt::Decl(Decl::Var(Box::new(VarDecl {
            span: DUMMY_SP,
            ctxt: SyntaxContext::empty(),
            kind: VarDeclKind::Const,
            declare: false,
            decls,
        })));
        insert_stmt_at_preamble(program, stmt);
    }

    fn current_class(&self) -> Option<ClassId> {
        self.class_stack.last().copied()
    }

    fn plan_for(&self, name: &Atom) -> Option<&PropertyPlan> {
        self.classified.plan.get(name)
    }

    fn private_atom(&self, name: &Atom) -> Option<Atom> {
        let class = self.current_class()?;
        match self.plan_for(name)? {
            PropertyPlan::Private { classes } if classes.contains(&class) => self
                .classified
                .private_atoms
                .get(&(class, name.clone()))
                .cloned(),
            _ => None,
        }
    }

    fn rewritten_key(&self, name: &Atom) -> Option<PropName> {
        match self.plan_for(name)? {
            PropertyPlan::Private { .. } | PropertyPlan::Retain => None,
            PropertyPlan::ShortIdent { .. } => {
                let ident = self.hoists.get(name)?.ident.clone();
                Some(PropName::Computed(ComputedPropName {
                    span: DUMMY_SP,
                    expr: Box::new(Expr::Ident(ident)),
                }))
            }
            PropertyPlan::Minify { short } => {
                // short names are valid identifiers by construction
                // (index_to_name yields [a-zA-Z]+), so a direct rename is
                // always representable
                Some(PropName::Ident(IdentName::new(short.clone(), DUMMY_SP)))
            }
        }
    }

    fn rewrite_prop_name(&self, name: &mut PropName) {
        let Some((atom, _)) = keys::from_prop_name(name) else {
            return;
        };
        if let Some(new_name) = self.rewritten_key(&atom) {
            *name = match (&*name, new_name) {
                (PropName::Computed(old), PropName::Computed(mut new)) => {
                    new.span = old.span;
                    PropName::Computed(new)
                }
                (old, PropName::Ident(mut ident)) => {
                    ident.span = old.span();
                    PropName::Ident(ident)
                }
                (_, other) => other,
            };
        }
    }

    fn rewrite_member_prop(&self, prop: &mut MemberProp) {
        let Some((atom, _)) = keys::from_member_prop(prop) else {
            return;
        };
        if let Some(private) = self.private_atom(&atom) {
            *prop = MemberProp::PrivateName(PrivateName {
                span: prop.span(),
                name: private,
            });
            return;
        }
        if let Some(new_name) = self.rewritten_key(&atom) {
            *prop = match new_name {
                PropName::Ident(ident) => MemberProp::Ident(ident),
                PropName::Computed(computed) => MemberProp::Computed(computed),
                PropName::Str(s) => MemberProp::Computed(ComputedPropName {
                    span: s.span,
                    expr: Box::new(Expr::Lit(Lit::Str(s))),
                }),
                _ => return,
            };
        }
    }

    fn rewrite_super_prop(&self, prop: &mut SuperProp) {
        let Some((atom, _)) = keys::from_super_prop(prop) else {
            return;
        };
        if let Some(new_name) = self.rewritten_key(&atom) {
            *prop = match new_name {
                PropName::Ident(ident) => SuperProp::Ident(ident),
                PropName::Computed(computed) => SuperProp::Computed(computed),
                PropName::Str(s) => SuperProp::Computed(ComputedPropName {
                    span: s.span,
                    expr: Box::new(Expr::Lit(Lit::Str(s))),
                }),
                _ => return,
            };
        }
    }

    fn private_for_prop_name(&self, name: &PropName) -> Option<Atom> {
        let (atom, _) = keys::from_prop_name(name)?;
        self.private_atom(&atom)
    }

    fn take_lit(&self, expr: &Expr) -> Option<Ident> {
        let atom = keys::as_lit_call(expr)?;
        self.lit_idents.get(&atom).cloned()
    }
}


/// True when the expression is (or is rooted at) a loader `__import("id")`
/// call — must stay in sync with collect.rs (see that file's rationale).
fn rooted_at_import_call(expr: &swc_ecma_ast::Expr) -> bool {
    match expr {
        swc_ecma_ast::Expr::Call(call) => matches!(
            &call.callee,
            swc_ecma_ast::Callee::Expr(boxed)
                if matches!(&**boxed, swc_ecma_ast::Expr::Ident(i) if i.sym.as_ref() == "__import")
        ),
        swc_ecma_ast::Expr::Member(member) => rooted_at_import_call(&member.obj),
        _ => false,
    }
}

impl VisitMut for Rewriter<'_> {
    fn visit_mut_expr(&mut self, n: &mut Expr) {
        if let Some(ident) = self.take_lit(n) {
            *n = Expr::Ident(ident);
            return;
        }
        match n {
            Expr::Member(member) => self.visit_mut_member_expr(member),
            Expr::SuperProp(super_prop) => self.visit_mut_super_prop_expr(super_prop),
            _ => n.visit_mut_children_with(self),
        }
    }

    fn visit_mut_class_decl(&mut self, n: &mut ClassDecl) {
        self.class_stack.push(ClassId(n.class.span.lo));
        n.visit_mut_children_with(self);
        self.class_stack.pop();
    }

    fn visit_mut_class_expr(&mut self, n: &mut ClassExpr) {
        self.class_stack.push(ClassId(n.class.span.lo));
        n.visit_mut_children_with(self);
        self.class_stack.pop();
    }

    fn visit_mut_class_member(&mut self, n: &mut ClassMember) {
        match n {
            ClassMember::Method(method) => {
                if let Some(private) = self.private_for_prop_name(&method.key) {
                    let method = std::mem::take(method);
                    *n = ClassMember::PrivateMethod(class_method_to_private(method, private));
                } else {
                    self.rewrite_prop_name(&mut method.key);
                }
            }
            ClassMember::ClassProp(prop) => {
                if let Some(private) = self.private_for_prop_name(&prop.key) {
                    let prop = std::mem::take(prop);
                    *n = ClassMember::PrivateProp(class_prop_to_private(prop, private));
                } else {
                    self.rewrite_prop_name(&mut prop.key);
                }
            }
            ClassMember::AutoAccessor(accessor) => {
                if let Key::Public(key) = &accessor.key
                    && let Some(private) = self.private_for_prop_name(key)
                {
                    accessor.key = Key::Private(PrivateName {
                        span: key.span(),
                        name: private,
                    });
                } else if let Key::Public(key) = &mut accessor.key {
                    self.rewrite_prop_name(key);
                }
            }
            _ => {}
        }
        n.visit_mut_children_with(self);
    }

    fn visit_mut_member_expr(&mut self, n: &mut MemberExpr) {
        n.obj.visit_mut_with(self);
        // Loader cross-chunk namespace reads (`__import(id).Prop` and chains
        // rooted at one) are a module-graph contract — the exporting chunk
        // publishes under the ORIGINAL name, so never rewrite the property
        // (collect.rs skips these sites for the same reason).
        if !rooted_at_import_call(&n.obj) {
            self.rewrite_member_prop(&mut n.prop);
        }
        if let MemberProp::Computed(computed) = &mut n.prop {
            computed.expr.visit_mut_with(self);
        }
    }

    fn visit_mut_super_prop_expr(&mut self, n: &mut SuperPropExpr) {
        self.rewrite_super_prop(&mut n.prop);
        if let SuperProp::Computed(computed) = &mut n.prop {
            computed.expr.visit_mut_with(self);
        }
    }

    fn visit_mut_prop(&mut self, n: &mut Prop) {
        match n {
            Prop::Shorthand(ident) => {
                if let Some(key) = self.rewritten_key(&ident.sym) {
                    let value = ident.clone();
                    *n = Prop::KeyValue(KeyValueProp {
                        key,
                        value: Box::new(Expr::Ident(value)),
                    });
                }
            }
            Prop::KeyValue(kv) => self.rewrite_prop_name(&mut kv.key),
            Prop::Getter(getter) => self.rewrite_prop_name(&mut getter.key),
            Prop::Setter(setter) => self.rewrite_prop_name(&mut setter.key),
            Prop::Method(MethodProp { key, .. }) => self.rewrite_prop_name(key),
            Prop::Assign(assign) => {
                if let Some(key) = self.rewritten_key(&assign.key.sym) {
                    *n = Prop::KeyValue(KeyValueProp {
                        key,
                        value: assign.value.clone(),
                    });
                }
            }
        }
        n.visit_mut_children_with(self);
    }

    fn visit_mut_key_value_pat_prop(&mut self, n: &mut KeyValuePatProp) {
        self.rewrite_prop_name(&mut n.key);
        n.visit_mut_children_with(self);
    }

    fn visit_mut_object_pat_prop(&mut self, n: &mut ObjectPatProp) {
        if let ObjectPatProp::Assign(assign) = n
            && let Some(key) = self.rewritten_key(&assign.key.id.sym)
        {
            let mut value: Box<Pat> = Box::new(Pat::Ident(assign.key.clone()));
            if let Some(default) = assign.value.clone() {
                value = Box::new(Pat::Assign(AssignPat {
                    span: assign.span,
                    left: value,
                    right: default,
                }));
            }
            *n = ObjectPatProp::KeyValue(KeyValuePatProp { key, value });
        }
        n.visit_mut_children_with(self);
    }
}

struct UsedIdents {
    names: HashSet<Atom>,
}

struct LitStrings {
    strings: HashSet<Atom>,
}

impl Visit for LitStrings {
    fn visit_expr(&mut self, n: &Expr) {
        if let Some(atom) = keys::as_lit_call(n) {
            self.strings.insert(atom);
        }
        n.visit_children_with(self);
    }
}

impl Visit for UsedIdents {
    fn visit_ident(&mut self, n: &Ident) {
        self.names.insert(n.sym.clone());
    }

    fn visit_ident_name(&mut self, n: &IdentName) {
        self.names.insert(n.sym.clone());
    }
}

fn class_method_to_private(method: ClassMethod, name: Atom) -> PrivateMethod {
    PrivateMethod {
        span: method.span,
        key: PrivateName {
            span: method.key.span(),
            name,
        },
        function: method.function,
        kind: method.kind,
        is_static: method.is_static,
        accessibility: method.accessibility,
        is_abstract: method.is_abstract,
        is_optional: method.is_optional,
        is_override: method.is_override,
    }
}

fn class_prop_to_private(prop: ClassProp, name: Atom) -> PrivateProp {
    PrivateProp {
        span: prop.span,
        ctxt: SyntaxContext::empty(),
        key: PrivateName {
            span: prop.key.span(),
            name,
        },
        value: prop.value,
        type_ann: prop.type_ann,
        is_static: prop.is_static,
        decorators: prop.decorators,
        accessibility: prop.accessibility,
        is_optional: prop.is_optional,
        is_override: prop.is_override,
        readonly: prop.readonly,
        definite: prop.definite,
    }
}

pub(crate) fn str_lit(atom: &Atom) -> Str {
    Str {
        span: DUMMY_SP,
        value: Wtf8Atom::new(atom.as_str()),
        raw: None,
    }
}
