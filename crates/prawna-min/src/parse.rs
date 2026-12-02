// Parsing, emission, and preamble insertion, ported from pobf
// (portal-hot, same author). See NOTICE.md.

use swc_common::{FileName, SourceMap, sync::Lrc};
use swc_ecma_ast::{
    EsVersion, Expr, ExprStmt, Lit, ModuleDecl, ModuleItem, Program, Script, Stmt, VarDeclKind,
};
use swc_ecma_codegen::{Config as CodegenConfig, Emitter, text_writer::JsWriter};
use swc_ecma_parser::{EsSyntax, Syntax, parse_file_as_module, parse_file_as_script};

use crate::Error;

pub struct ParsedBundle {
    pub name: String,
    pub program: Program,
    pub cm: Lrc<SourceMap>,
}

pub struct ParsedJob {
    pub bundles: Vec<ParsedBundle>,
}

pub fn parse_sources(named: &[(String, String)]) -> Result<ParsedJob, Error> {
    let mut bundles = Vec::with_capacity(named.len());
    for (name, source) in named {
        bundles.push(parse_bundle(name, source)?);
    }
    Ok(ParsedJob { bundles })
}

fn parse_bundle(name: &str, source: &str) -> Result<ParsedBundle, Error> {
    let cm: Lrc<SourceMap> = Lrc::new(SourceMap::default());
    let fm = cm.new_source_file(
        Lrc::new(FileName::Custom(name.to_string())),
        source.to_string(),
    );
    let syntax = Syntax::Es(EsSyntax {
        allow_return_outside_function: true,
        auto_accessors: true,
        ..EsSyntax::default()
    });

    let program = match parse_as_module(&fm, syntax) {
        Ok(module) => Program::Module(module),
        Err(module_err) => match parse_as_script(&fm, syntax) {
            Ok(script) => Program::Script(script),
            Err(script_err) => {
                return Err(Error::Parse {
                    filename: name.to_string(),
                    message: format!("{module_err}; script: {script_err}"),
                });
            }
        },
    };

    Ok(ParsedBundle {
        name: name.to_string(),
        program,
        cm,
    })
}

fn parse_as_module(
    fm: &swc_common::SourceFile,
    syntax: Syntax,
) -> Result<swc_ecma_ast::Module, String> {
    let mut errors = Vec::new();
    match parse_file_as_module(fm, syntax, EsVersion::EsNext, None, &mut errors) {
        Ok(module) if errors.is_empty() => Ok(module),
        Ok(_) => Err(format!("{errors:?}")),
        Err(err) => Err(format!("{err:?}")),
    }
}

fn parse_as_script(fm: &swc_common::SourceFile, syntax: Syntax) -> Result<Script, String> {
    let mut errors = Vec::new();
    match parse_file_as_script(fm, syntax, EsVersion::EsNext, None, &mut errors) {
        Ok(script) if errors.is_empty() => Ok(script),
        Ok(_) => Err(format!("{errors:?}")),
        Err(err) => Err(format!("{err:?}")),
    }
}

/// Compact (whitespace-free) emission. Formatting only.
pub fn emit_program(program: &Program, cm: &Lrc<SourceMap>, minify: bool) -> Result<String, Error> {
    let mut buf = Vec::new();
    {
        let comments: Option<&dyn swc_common::comments::Comments> = None;
        let mut emitter = Emitter {
            cfg: CodegenConfig::default()
                .with_target(EsVersion::EsNext)
                .with_minify(minify),
            cm: cm.clone(),
            comments,
            wr: JsWriter::new(cm.clone(), "\n", &mut buf, None),
        };
        match program {
            Program::Module(module) => {
                emitter.emit_module(module).map_err(|err| Error::Rewrite {
                    message: format!("codegen: {err}"),
                })?
            }
            Program::Script(script) => {
                emitter.emit_script(script).map_err(|err| Error::Rewrite {
                    message: format!("codegen: {err}"),
                })?
            }
        }
    }
    String::from_utf8(buf).map_err(|err| Error::Rewrite {
        message: format!("codegen utf-8: {err}"),
    })
}

fn is_directive(stmt: &Stmt) -> bool {
    matches!(
        stmt,
        Stmt::Expr(ExprStmt {
            expr,
            ..
        }) if matches!(&**expr, Expr::Lit(Lit::Str(_)))
    )
}

pub fn insert_stmt_at_preamble(program: &mut Program, stmt: Stmt) {
    match program {
        Program::Module(module) => {
            let mut index = 0;
            for item in &module.body {
                match item {
                    ModuleItem::ModuleDecl(ModuleDecl::Import(_)) => index += 1,
                    ModuleItem::Stmt(s) if is_directive(s) => index += 1,
                    _ => break,
                }
            }
            module.body.insert(index, ModuleItem::Stmt(stmt));
        }
        Program::Script(script) => {
            let mut index = 0;
            for s in &script.body {
                if is_directive(s) {
                    index += 1;
                } else {
                    break;
                }
            }
            script.body.insert(index, stmt);
        }
    }
}

/// True when every top-level statement is a directive (an empty program is).
pub fn is_effectively_empty(program: &Program) -> bool {
    let stmts: &[Stmt] = match program {
        Program::Module(m) => return m.body.is_empty(),
        Program::Script(s) => &s.body,
    };
    stmts.iter().all(is_directive)
}

#[allow(dead_code)]
fn _unused(_: VarDeclKind) {}
