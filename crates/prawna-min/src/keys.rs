// Property-key extraction from AST positions, ported from pobf
// (portal-hot, same author). See NOTICE.md.

use swc_atoms::Atom;
use swc_ecma_ast::{Callee, ComputedPropName, Expr, Lit, MemberProp, PropName, Str, SuperProp};

use crate::collect::Access;

pub fn atom_from_str(s: &Str) -> Option<Atom> {
    s.value.as_atom().cloned()
}

fn peel(expr: &Expr) -> &Expr {
    match expr {
        Expr::Paren(paren) => peel(&paren.expr),
        other => other,
    }
}

/// Reads an expression as a static string, treating a no-substitution
/// template literal the same as a quoted string.
pub fn string_atom(expr: &Expr) -> Option<Atom> {
    match peel(expr) {
        Expr::Lit(Lit::Str(s)) => atom_from_str(s),
        Expr::Tpl(tpl) if tpl.exprs.is_empty() && tpl.quasis.len() == 1 => {
            Some(tpl.quasis[0].raw.clone())
        }
        _ => None,
    }
}

/// `$lit("foo")` — a per-site escape hatch keeping that string verbatim:
/// not a Site of Property `foo`, and the call is replaced by the string.
pub fn as_lit_call(expr: &Expr) -> Option<Atom> {
    let Expr::Call(call) = peel(expr) else {
        return None;
    };
    let Callee::Expr(callee) = &call.callee else {
        return None;
    };
    let Expr::Ident(ident) = peel(callee) else {
        return None;
    };
    if ident.sym != "$lit" || call.args.len() != 1 {
        return None;
    }
    let arg = &call.args[0];
    if arg.spread.is_some() {
        return None;
    }
    string_atom(&arg.expr)
}

pub fn from_computed_expr(expr: &Expr) -> Option<(Atom, Access)> {
    match peel(expr) {
        Expr::Lit(Lit::Num(_) | Lit::BigInt(_)) => None,
        other => string_atom(other).map(|atom| (atom, Access::StrLit)),
    }
}

pub fn from_prop_name(name: &PropName) -> Option<(Atom, Access)> {
    match name {
        PropName::Ident(ident) => Some((ident.sym.clone(), Access::Ident)),
        // Quoted object/class keys can still become Symbol; they are not String access.
        PropName::Str(s) => Some((atom_from_str(s)?, Access::Ident)),
        PropName::Computed(ComputedPropName { expr, .. }) => from_computed_expr(expr),
        PropName::Num(_) | PropName::BigInt(_) => None,
    }
}

pub fn from_member_prop(prop: &MemberProp) -> Option<(Atom, Access)> {
    match prop {
        MemberProp::Ident(ident) => Some((ident.sym.clone(), Access::Ident)),
        MemberProp::Computed(ComputedPropName { expr, .. }) => from_computed_expr(expr),
        MemberProp::PrivateName(_) => None,
    }
}

pub fn from_super_prop(prop: &SuperProp) -> Option<(Atom, Access)> {
    match prop {
        SuperProp::Ident(ident) => Some((ident.sym.clone(), Access::Ident)),
        SuperProp::Computed(ComputedPropName { expr, .. }) => from_computed_expr(expr),
    }
}
