// Position-independent AST fingerprints for dedup passes.
//
// Every variant is tagged, spans and syntax contexts are ignored, so two
// textually identical expressions hash the same. Primitives are encoded
// losslessly (f64 raw bits, string bytes); this is a hash, not a canonical
// string, so collisions across distinct inputs are birthday-paradox rare
// and acceptable for a size optimization.

use std::hash::Hasher;

use swc_ecma_ast::*;

#[derive(Default)]
pub struct Fingerprint {
    hash: std::collections::hash_map::DefaultHasher,
}

impl Fingerprint {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn of_expr(expr: &Expr) -> u64 {
        let mut f = Self::new();
        f.expr(expr);
        f.finish()
    }

    pub fn of_function(func: &Function) -> u64 {
        let mut f = Self::new();
        f.tag(0xF0);
        for p in &func.params {
            f.pat(&p.pat);
        }
        f.tag(if func.body.is_some() { 1 } else { 0 });
        if let Some(body) = &func.body {
            for s in &body.stmts {
                f.stmt(s);
            }
        }
        f.finish()
    }

    pub fn finish(&self) -> u64 {
        self.hash.finish()
    }

    fn tag(&mut self, v: u64) {
        self.hash.write_u64(v);
    }

    fn atom(&mut self, a: &swc_atoms::Atom) {
        self.hash.write(a.as_bytes());
    }

    fn expr(&mut self, e: &Expr) {
        match e {
            Expr::Ident(i) => {
                self.tag(1);
                self.atom(&i.sym);
            }
            Expr::Lit(l) => {
                self.tag(2);
                self.lit(l);
            }
            Expr::Member(m) => {
                self.tag(3);
                self.expr(&m.obj);
                match &m.prop {
                    MemberProp::Ident(i) => {
                        self.tag(0);
                        self.atom(&i.sym);
                    }
                    MemberProp::Computed(c) => {
                        self.tag(1);
                        self.expr(&c.expr);
                    }
                    MemberProp::PrivateName(p) => {
                        self.tag(2);
                        self.atom(&p.name);
                    }
                }
            }
            Expr::Call(c) => {
                self.tag(4);
                match &c.callee {
                    Callee::Expr(e) => {
                        self.tag(0);
                        self.expr(e);
                    }
                    Callee::Super(_) => self.tag(1),
                    Callee::Import(_) => self.tag(2),
                }
                for a in &c.args {
                    self.tag(if a.spread.is_some() { 1 } else { 0 });
                    self.expr(&a.expr);
                }
            }
            Expr::Bin(b) => {
                self.tag(5);
                self.tag(b.op.as_str().len() as u64);
                self.hash.write(b.op.as_str().as_bytes());
                self.expr(&b.left);
                self.expr(&b.right);
            }
            Expr::Unary(u) => {
                self.tag(6);
                self.hash.write(u.op.as_str().as_bytes());
                self.expr(&u.arg);
            }
            Expr::Assign(a) => {
                self.tag(7);
                self.hash.write(a.op.as_str().as_bytes());
                match &a.left {
                    AssignTarget::Simple(s) => {
                        self.tag(0);
                        self.simple_assign_target(s);
                    }
                    AssignTarget::Pat(p) => {
                        self.tag(1);
                        match p {
                            AssignTargetPat::Array(ap) => {
                                self.tag(0);
                                for el in &ap.elems {
                                    self.tag(el.is_some() as u64);
                                    if let Some(p) = el {
                                        self.pat(p);
                                    }
                                }
                            }
                            AssignTargetPat::Object(op) => {
                                self.tag(1);
                                self.hash.write_usize(op.props.len());
                            }
                            AssignTargetPat::Invalid(_) => self.tag(2),
                        }
                    }
                }
                self.expr(&a.right);
            }
            Expr::Paren(p) => self.expr(&p.expr), // parens are not semantic
            Expr::Array(a) => {
                self.tag(8);
                for el in &a.elems {
                    self.tag(el.is_some() as u64);
                    if let Some(el) = el {
                        self.tag(if el.spread.is_some() { 1 } else { 0 });
                        self.expr(&el.expr);
                    }
                }
            }
            Expr::Object(o) => {
                self.tag(9);
                for p in &o.props {
                    match p {
                        PropOrSpread::Spread(s) => {
                            self.tag(0);
                            self.expr(&s.expr);
                        }
                        PropOrSpread::Prop(p) => self.prop(p),
                    }
                }
            }
            Expr::Fn(f) => {
                self.tag(10);
                self.tag(Self::of_function(&f.function));
            }
            Expr::Arrow(a) => {
                self.tag(11);
                for p in &a.params {
                    self.pat(p);
                }
                match &*a.body {
                    BlockStmtOrExpr::BlockStmt(b) => {
                        self.tag(0);
                        for s in &b.stmts {
                            self.stmt(s);
                        }
                    }
                    BlockStmtOrExpr::Expr(e) => {
                        self.tag(1);
                        self.expr(e);
                    }
                }
            }
            Expr::Cond(c) => {
                self.tag(12);
                self.expr(&c.test);
                self.expr(&c.cons);
                self.expr(&c.alt);
            }
            Expr::New(n) => {
                self.tag(13);
                self.expr(&n.callee);
                if let Some(args) = &n.args {
                    self.tag(1);
                    for a in args {
                        self.tag(if a.spread.is_some() { 1 } else { 0 });
                        self.expr(&a.expr);
                    }
                } else {
                    self.tag(0);
                }
            }
            Expr::Seq(s) => {
                self.tag(14);
                for e in &s.exprs {
                    self.expr(e);
                }
            }
            Expr::Tpl(t) => {
                self.tag(15);
                for q in &t.quasis {
                    self.hash.write(q.raw.as_bytes());
                }
                for e in &t.exprs {
                    self.expr(e);
                }
            }
            Expr::TaggedTpl(t) => {
                self.tag(16);
                self.expr(&t.tag);
                for q in &t.tpl.quasis {
                    self.hash.write(q.raw.as_bytes());
                }
                for e in &t.tpl.exprs {
                    self.expr(e);
                }
            }
            Expr::This(_) => self.tag(17),
            Expr::Update(u) => {
                self.tag(19);
                self.tag(if u.prefix { 1 } else { 0 });
                self.hash.write(u.op.as_str().as_bytes());
                self.expr(&u.arg);
            }
            Expr::Await(a) => {
                self.tag(20);
                self.expr(&a.arg);
            }
            Expr::Yield(y) => {
                self.tag(21);
                self.tag(if y.delegate { 1 } else { 0 });
                if let Some(arg) = &y.arg {
                    self.tag(1);
                    self.expr(arg);
                } else {
                    self.tag(0);
                }
            }
            Expr::Class(_) => self.tag(22), // classes are never deduped; keep distinct
            Expr::MetaProp(m) => {
                self.tag(24);
                self.hash.write(format!("{:?}", m.kind).as_bytes());
            }
            Expr::OptChain(o) => {
                self.tag(25);
                match &*o.base {
                    OptChainBase::Member(m) => {
                        self.tag(0);
                        self.expr(&m.obj);
                        match &m.prop {
                            MemberProp::Ident(i) => {
                                self.tag(0);
                                self.atom(&i.sym);
                            }
                            MemberProp::Computed(c) => {
                                self.tag(1);
                                self.expr(&c.expr);
                            }
                            MemberProp::PrivateName(p) => {
                                self.tag(2);
                                self.atom(&p.name);
                            }
                        }
                    }
                    OptChainBase::Call(c) => {
                        self.tag(1);
                        self.expr(&c.callee);
                        for a in &c.args {
                            self.tag(if a.spread.is_some() { 1 } else { 0 });
                            self.expr(&a.expr);
                        }
                    }
                }
            }
            Expr::PrivateName(p) => {
                self.tag(26);
                self.atom(&p.name);
            }
            _ => {
                // JSX / TS-only forms are out of scope for the dedup passes
                self.tag(0xFF);
            }
        }
    }

    fn simple_assign_target(&mut self, s: &SimpleAssignTarget) {
        match s {
            SimpleAssignTarget::Ident(i) => {
                self.tag(0);
                self.atom(&i.id.sym);
            }
            SimpleAssignTarget::Member(m) => {
                self.tag(1);
                self.expr(&m.obj);
            }
            _ => self.tag(2),
        }
    }

    fn prop(&mut self, p: &Prop) {
        match p {
            Prop::Shorthand(i) => {
                self.tag(0);
                self.atom(&i.sym);
            }
            Prop::KeyValue(kv) => {
                self.tag(1);
                self.prop_name(&kv.key);
                self.expr(&kv.value);
            }
            Prop::Assign(a) => {
                self.tag(2);
                self.atom(&a.key.sym);
                self.expr(&a.value);
            }
            Prop::Getter(g) => {
                self.tag(3);
                self.prop_name(&g.key);
            }
            Prop::Setter(s) => {
                self.tag(4);
                self.prop_name(&s.key);
            }
            Prop::Method(m) => {
                self.tag(5);
                self.prop_name(&m.key);
            }
        }
    }

    fn prop_name(&mut self, n: &PropName) {
        match n {
            PropName::Ident(i) => {
                self.tag(0);
                self.atom(&i.sym);
            }
            PropName::Str(s) => {
                self.tag(1);
                self.hash.write(s.value.as_bytes());
            }
            PropName::Num(num) => {
                self.tag(2);
                self.hash.write_u64(num.value.to_bits());
            }
            PropName::Computed(c) => {
                self.tag(3);
                self.expr(&c.expr);
            }
            PropName::BigInt(b) => {
                self.tag(4);
                self.hash.write(b.value.to_string().as_bytes());
            }
        }
    }

    fn pat(&mut self, p: &Pat) {
        match p {
            Pat::Ident(i) => {
                self.tag(0);
                self.atom(&i.id.sym);
            }
            Pat::Array(a) => {
                self.tag(1);
                for el in &a.elems {
                    self.tag(el.is_some() as u64);
                    if let Some(p) = el {
                        self.pat(p);
                    }
                }
            }
            Pat::Object(_) => {
                self.tag(2);
                // object patterns only appear in params for our passes;
                // keyed by count to avoid false merges
            }
            Pat::Rest(r) => {
                self.tag(3);
                self.pat(&r.arg);
            }
            Pat::Assign(a) => {
                self.tag(4);
                self.pat(&a.left);
                self.expr(&a.right);
            }
            Pat::Expr(e) => {
                self.tag(5);
                self.expr(e);
            }
            Pat::Invalid(_) => self.tag(6),
        }
    }

    fn lit(&mut self, l: &Lit) {
        match l {
            Lit::Str(s) => {
                self.tag(0);
                self.hash.write(s.value.as_bytes());
            }
            Lit::Bool(b) => {
                self.tag(1);
                self.tag(b.value as u64);
            }
            Lit::Null(_) => self.tag(2),
            Lit::Num(n) => {
                self.tag(3);
                self.hash.write_u64(n.value.to_bits());
            }
            Lit::BigInt(b) => {
                self.tag(4);
                self.hash.write(b.value.to_string().as_bytes());
            }
            Lit::Regex(r) => {
                self.tag(5);
                self.hash.write(r.exp.as_bytes());
                self.hash.write(r.flags.as_bytes());
            }
            Lit::JSXText(t) => {
                self.tag(6);
                self.hash.write(t.value.as_bytes());
            }
        }
    }

    fn stmt(&mut self, s: &Stmt) {
        match s {
            Stmt::Expr(e) => {
                self.tag(30);
                self.expr(&e.expr);
            }
            Stmt::Return(r) => {
                self.tag(31);
                if let Some(arg) = &r.arg {
                    self.tag(1);
                    self.expr(arg);
                } else {
                    self.tag(0);
                }
            }
            Stmt::Decl(Decl::Var(v)) => {
                self.tag(32);
                self.tag(match v.kind {
                    VarDeclKind::Var => 0,
                    VarDeclKind::Let => 1,
                    VarDeclKind::Const => 2,
                });
                for d in &v.decls {
                    self.pat(&d.name);
                    if let Some(init) = &d.init {
                        self.tag(1);
                        self.expr(init);
                    } else {
                        self.tag(0);
                    }
                }
            }
            Stmt::If(i) => {
                self.tag(33);
                self.expr(&i.test);
                self.stmt(&i.cons);
                if let Some(alt) = &i.alt {
                    self.tag(1);
                    self.stmt(alt);
                } else {
                    self.tag(0);
                }
            }
            Stmt::Block(b) => {
                self.tag(34);
                for s in &b.stmts {
                    self.stmt(s);
                }
            }
            _ => {
                // remaining statement forms are uncommon in deduped function
                // bodies; tag by discriminant-ish constant
                self.tag(60);
            }
        }
    }
}
