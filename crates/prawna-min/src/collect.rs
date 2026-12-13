use std::collections::{HashMap, HashSet};

use swc_atoms::Atom;
use swc_common::BytePos;
use swc_ecma_ast::{
    AssignPatProp, Class, ClassDecl, ClassExpr, ClassMethod, ClassProp, Constructor, Expr,
    Function, Key, KeyValuePatProp, KeyValueProp, MemberExpr, MethodProp, ModuleDecl, ModuleItem,
    PrivateMethod, PrivateProp, Prop, SuperPropExpr,
};
use swc_ecma_visit::{Visit, VisitWith};

use crate::keys;
use crate::parse::ParsedJob;

/// True when `expr` is a call to the loader's cross-chunk import function:
/// `__import("id")` (the callee identifier is `__import` after the loader's
/// transform, and stays unrenamed because it is the register-call contract).
/// True when the expression is (or is rooted at) a loader `__import("id")`
/// call: `__import(id).Prop` and `__import(id)["Prop"].Sub` both read
/// cross-chunk namespace members whose names are the module-graph contract.
fn rooted_at_import_call(expr: &swc_ecma_ast::Expr) -> bool {
    match expr {
        swc_ecma_ast::Expr::Call(_) => is_import_call(expr),
        swc_ecma_ast::Expr::Member(member) => rooted_at_import_call(&member.obj),
        _ => false,
    }
}

fn is_import_call(expr: &swc_ecma_ast::Expr) -> bool {
    if let swc_ecma_ast::Expr::Call(call) = expr {
        if let swc_ecma_ast::Callee::Expr(boxed) = &call.callee {
            if let swc_ecma_ast::Expr::Ident(ident) = &**boxed {
                return ident.sym == "__import";
            }
        }
    }
    false
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct BundleId(pub usize);

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct ClassId(pub BytePos);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Access {
    Ident,
    StrLit,
}

#[derive(Debug, Clone)]
pub struct Site {
    pub property: Atom,
    pub bundle: BundleId,
    pub access: Access,
    pub owner: Option<ClassId>,
    pub declared: bool,
    /// True only for member (`obj.prop` / `obj["prop"]`) and super-prop
    /// positions — the places a WASM instance's ABI names are read. Object
    /// literal/pattern keys are not member positions: app code may build
    /// objects whose keys happen to share a WASM export's name (a JS-level
    /// re-export binding), which is consistently renamed like any Property.
    pub member: bool,
}

#[derive(Debug, Clone)]
pub struct ClassInfo {
    pub id: ClassId,
    pub name: String,
}

#[derive(Debug, Clone)]
pub struct Collection {
    pub sites: Vec<Site>,
    pub classes: Vec<ClassInfo>,
    pub existing_privates: HashMap<ClassId, HashSet<Atom>>,
    pub bundle_names: Vec<String>,
}

pub fn collect_sites(parsed: &ParsedJob) -> Collection {
    let mut collection = Collection {
        sites: Vec::new(),
        classes: Vec::new(),
        existing_privates: HashMap::new(),
        bundle_names: parsed.bundles.iter().map(|b| b.name.clone()).collect(),
    };
    for (index, bundle) in parsed.bundles.iter().enumerate() {
        let mut visitor = Collector {
            bundle: BundleId(index),
            collection: &mut collection,
            class_stack: Vec::new(),
            nested_fn: 0,
            skip_next_fn: false,
        };
        bundle.program.visit_with(&mut visitor);
    }
    collection
}

struct ClassFrame {
    id: ClassId,
    name: Option<Atom>,
}

struct Collector<'a> {
    bundle: BundleId,
    collection: &'a mut Collection,
    class_stack: Vec<ClassFrame>,
    nested_fn: u32,
    skip_next_fn: bool,
}

impl Collector<'_> {
    fn current_class(&self) -> Option<ClassId> {
        self.class_stack.last().map(|frame| frame.id)
    }

    fn class_this_owner(&self) -> Option<ClassId> {
        if self.nested_fn == 0 {
            self.current_class()
        } else {
            None
        }
    }

    fn owner_for_obj(&self, obj: &Expr) -> Option<ClassId> {
        let class = self.class_this_owner()?;
        match obj {
            Expr::This(_) => Some(class),
            Expr::Ident(ident)
                if self
                    .class_stack
                    .last()
                    .and_then(|frame| frame.name.as_ref())
                    == Some(&ident.sym) =>
            {
                Some(class)
            }
            _ => None,
        }
    }

    fn enter_class(&mut self, class: &Class, name: Option<Atom>) {
        let id = ClassId(class.span.lo);
        let display = name
            .as_ref()
            .map(|atom| atom.to_string())
            .unwrap_or_else(|| format!("<anonymous@{}>", id.0.0));
        self.collection
            .classes
            .push(ClassInfo { id, name: display });
        self.class_stack.push(ClassFrame { id, name });
    }

    fn exit_class(&mut self) {
        self.class_stack.pop();
    }

    fn record(&mut self, property: Atom, access: Access, owner: Option<ClassId>, declared: bool) {
        self.record_at(property, access, owner, declared, false);
    }

    fn record_at(
        &mut self,
        property: Atom,
        access: Access,
        owner: Option<ClassId>,
        declared: bool,
        member: bool,
    ) {
        self.collection.sites.push(Site {
            property,
            bundle: self.bundle,
            access,
            owner,
            declared,
            member,
        });
    }

    fn record_prop_name(&mut self, name: &swc_ecma_ast::PropName, declared: bool) {
        if let Some((property, access)) = keys::from_prop_name(name) {
            let owner = if declared { self.current_class() } else { None };
            self.record(property, access, owner, declared);
        }
    }
}

impl Visit for Collector<'_> {
    fn visit_module_item(&mut self, n: &ModuleItem) {
        match n {
            ModuleItem::ModuleDecl(ModuleDecl::Import(_))
            | ModuleItem::ModuleDecl(ModuleDecl::ExportNamed(_))
            | ModuleItem::ModuleDecl(ModuleDecl::ExportAll(_)) => {}
            _ => n.visit_children_with(self),
        }
    }

    fn visit_class_decl(&mut self, n: &ClassDecl) {
        self.enter_class(&n.class, Some(n.ident.sym.clone()));
        n.visit_children_with(self);
        self.exit_class();
    }

    fn visit_class_expr(&mut self, n: &ClassExpr) {
        self.enter_class(&n.class, n.ident.as_ref().map(|ident| ident.sym.clone()));
        n.visit_children_with(self);
        self.exit_class();
    }

    fn visit_function(&mut self, n: &Function) {
        if self.skip_next_fn {
            self.skip_next_fn = false;
            n.visit_children_with(self);
            return;
        }
        self.nested_fn += 1;
        n.visit_children_with(self);
        self.nested_fn -= 1;
    }

    fn visit_class_method(&mut self, n: &ClassMethod) {
        self.record_prop_name(&n.key, true);
        self.skip_next_fn = true;
        n.function.visit_with(self);
    }

    fn visit_private_method(&mut self, n: &PrivateMethod) {
        if let Some(class) = self.current_class() {
            self.collection
                .existing_privates
                .entry(class)
                .or_default()
                .insert(n.key.name.clone());
        }
        self.skip_next_fn = true;
        n.function.visit_with(self);
    }

    fn visit_class_prop(&mut self, n: &ClassProp) {
        self.record_prop_name(&n.key, true);
        n.value.visit_with(self);
    }

    fn visit_private_prop(&mut self, n: &PrivateProp) {
        if let Some(class) = self.current_class() {
            self.collection
                .existing_privates
                .entry(class)
                .or_default()
                .insert(n.key.name.clone());
        }
        n.value.visit_with(self);
    }

    fn visit_constructor(&mut self, n: &Constructor) {
        n.params.visit_with(self);
        n.body.visit_with(self);
    }

    fn visit_auto_accessor(&mut self, n: &swc_ecma_ast::AutoAccessor) {
        match &n.key {
            Key::Public(name) => self.record_prop_name(name, true),
            Key::Private(priv_name) => {
                if let Some(class) = self.current_class() {
                    self.collection
                        .existing_privates
                        .entry(class)
                        .or_default()
                        .insert(priv_name.name.clone());
                }
            }
        }
        n.value.visit_with(self);
    }

    fn visit_member_expr(&mut self, n: &MemberExpr) {
        // The loader's cross-chunk import reads (`__import(id)["Prop"]`) are a
        // module-graph contract: the exporting chunk publishes the property
        // under its ORIGINAL name, so a rename here (Minify tier) desyncs the
        // importer from the exporter (found at scale, Safe fixture). Skip the
        // property when the object is a `__import(...)` call — but still
        // descend, since arguments/inner expressions may contain sites.
        if !rooted_at_import_call(&n.obj) {
            if let Some((property, access)) = keys::from_member_prop(&n.prop) {
                let owner = self.owner_for_obj(&n.obj);
                self.record_at(property, access, owner, false, true);
            }
        }
        n.visit_children_with(self);
    }

    fn visit_super_prop_expr(&mut self, n: &SuperPropExpr) {
        // `super.foo` walks the prototype chain — not class-private.
        if let Some((property, access)) = keys::from_super_prop(&n.prop) {
            self.record_at(property, access, None, false, true);
        }
        n.visit_children_with(self);
    }

    fn visit_prop(&mut self, n: &Prop) {
        match n {
            Prop::Shorthand(ident) => {
                self.record(ident.sym.clone(), Access::Ident, None, false);
                n.visit_children_with(self);
            }
            Prop::KeyValue(KeyValueProp { key, value }) => {
                self.record_prop_name(key, false);
                value.visit_with(self);
            }
            Prop::Assign(assign) => {
                self.record(assign.key.sym.clone(), Access::Ident, None, false);
                assign.value.visit_with(self);
            }
            Prop::Getter(getter) => {
                self.record_prop_name(&getter.key, false);
                getter.body.visit_with(self);
            }
            Prop::Setter(setter) => {
                self.record_prop_name(&setter.key, false);
                setter.param.visit_with(self);
                setter.body.visit_with(self);
            }
            Prop::Method(MethodProp { key, function }) => {
                self.record_prop_name(key, false);
                function.visit_with(self);
            }
        }
    }

    fn visit_key_value_pat_prop(&mut self, n: &KeyValuePatProp) {
        self.record_prop_name(&n.key, false);
        n.value.visit_with(self);
    }

    fn visit_assign_pat_prop(&mut self, n: &AssignPatProp) {
        self.record(n.key.id.sym.clone(), Access::Ident, None, false);
        n.value.visit_with(self);
    }
}
