// prawna-min: aggressive JS minifier (PLAN.md R-2).
//
// Property machinery (collect/classify/rewrite/keys/builtins/parse) is a
// minification variant of pobf's obfuscation passes (portal-hot, same
// author; see NOTICE.md): bundle-scoped properties become deterministic
// hoisted string constants (publicizable), class-scoped become `#private`,
// cross-bundle and string-keyed become global short names. The hoisting,
// function-dedup, and pure-call passes are new.

pub mod builtins;
pub mod classify;
pub mod collect;
pub mod fingerprint;
pub mod fn_dedup;
pub mod hoist;
pub mod keys;
pub mod parse;
pub mod rewrite;

use std::collections::HashSet;

pub use classify::{Decision, Rewrite};
pub use fn_dedup::DedupStats;
pub use hoist::HoistStats;

/// Which passes to run. Each pass is independently opt-out (PLAN.md R-2
/// acceptance: "an opt-out comment or config disables each pass
/// independently").
#[derive(Debug, Clone)]
pub struct Passes {
    /// Property shrinking / ShortIdent / #private waterfall.
    pub properties: bool,
    /// SWC's own minify pass (mangles locals, compresses).
    pub swc_minify: bool,
    /// Hoist repeated `K.prop` reads on plain const objects.
    pub hoist_props: bool,
    /// Collapse identical top-level function bodies into one + forwarders.
    pub fn_dedup: bool,
    /// Hoist repeated inferred-pure builtin calls.
    pub pure_calls: bool,
}

impl Default for Passes {
    fn default() -> Self {
        Self {
            properties: true,
            swc_minify: true,
            hoist_props: true,
            fn_dedup: true,
            pure_calls: true,
        }
    }
}

/// Properties that must appear verbatim, plus ECMAScript builtins by default.
#[derive(Debug, Clone)]
pub struct RetainSet {
    names: HashSet<String>,
    builtins: bool,
}

impl Default for RetainSet {
    fn default() -> Self {
        Self {
            names: HashSet::new(),
            builtins: true,
        }
    }
}

impl RetainSet {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn names<I, S>(iter: I) -> Self
    where
        I: IntoIterator<Item = S>,
        S: Into<String>,
    {
        Self {
            names: iter.into_iter().map(Into::into).collect(),
            builtins: true,
        }
    }

    pub fn without_builtins(mut self) -> Self {
        self.builtins = false;
        self
    }

    pub fn insert(&mut self, name: impl Into<String>) {
        self.names.insert(name.into());
    }

    pub fn contains(&self, name: &str) -> bool {
        self.names.contains(name) || (self.builtins && builtins::is_builtin(name))
    }
}

#[derive(Debug, Clone)]
pub struct Job {
    /// (name, source) per bundle, in dependency order
    pub bundles: Vec<(String, String)>,
    pub retain: RetainSet,
    pub seed: u64,
    pub passes: Passes,
    /// minimum estimated byte savings for a hoisting/dedup rewrite to land
    pub min_savings_bytes: usize,
    /// compact codegen
    pub minify: bool,
}

#[derive(Debug, Default)]
pub struct Stats {
    pub decisions: Vec<Decision>,
    pub dedup: DedupStats,
    pub pure_calls: HoistStats,
    pub static_props: HoistStats,
}

#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error("{filename}: {message}")]
    Parse { filename: String, message: String },
    #[error("{message}")]
    Rewrite { message: String },
}

fn compress_options() -> Option<swc_ecma_minifier::option::CompressOptions> {
    Some(swc_ecma_minifier::option::CompressOptions {
        ..Default::default()
    })
}

/// Run the configured passes over `job`, returning (name, source) bundles
/// and per-pass stats.
pub fn minify_job(job: &Job) -> Result<(Vec<(String, String)>, Stats), Error> {
    swc_common::GLOBALS.set(&swc_common::Globals::new(), || {
        let (out, stats) = run_pipeline(job, true)?;
        // SWC's compress pass can produce invalid output in edge cases
        // (observed 2026-12-04: sequence-expression var initializers
        // re-parse as declarations — `let n=t={},e.a&&(...)` — on Vite's
        // modulepreload polyfill). Verify the output parses; on failure,
        // rerun with the compress pass disabled (mangle only).
        let invalid = out
            .iter()
            .any(|(name, source)| parse::parse_sources(&[(name.clone(), source.clone())]).is_err());
        if invalid {
            return run_pipeline(job, false);
        }
        Ok((out, stats))
    })
}

fn run_pipeline(job: &Job, compress: bool) -> Result<(Vec<(String, String)>, Stats), Error> {
    let mut stats = Stats::default();
    let mut parsed = parse::parse_sources(&job.bundles)?;

    if job.passes.swc_minify {
        for bundle in &mut parsed.bundles {
            // the minifier's mangle pass identifies bindings by the
            // syntax contexts the resolver assigns; running optimize on
            // un-resolved input mangles distinct bindings to the same
            // name (observed: duplicate arrow params `(n,n)`)
            let unresolved_mark = swc_common::Mark::new();
            let top_level_mark = swc_common::Mark::new();
            swc_ecma_visit::VisitMutWith::visit_mut_with(
                &mut bundle.program,
                &mut swc_ecma_transforms_base::resolver(unresolved_mark, top_level_mark, false),
            );
            bundle.program = swc_ecma_minifier::optimize(
                bundle.program.clone(),
                bundle.cm.clone(),
                None,
                None,
                &swc_ecma_minifier::option::MinifyOptions {
                    compress: if compress { compress_options() } else { None },
                    mangle: Some(swc_ecma_minifier::option::MangleOptions {
                        top_level: Some(true),
                        // the register-call contract names must survive the
                        // mangler: __import/__export/__reexportAll are the
                        // loader's calling convention, and per-chunk minify
                        // renames them independently (they're params, so the
                        // mangler treats them as private) — a mismatched
                        // rename desyncs the chunk protocol at load time
                        reserved: ["__import", "__export", "__reexportAll"]
                            .iter()
                            .map(|s| (*s).into())
                            .collect(),
                        ..Default::default()
                    }),
                    ..Default::default()
                },
                &swc_ecma_minifier::option::ExtraOptions {
                    unresolved_mark,
                    top_level_mark,
                    mangle_name_cache: None,
                },
            );
        }
    }

    if job.passes.pure_calls {
        stats.pure_calls = hoist::hoist_pure_calls(&mut parsed, job.min_savings_bytes);
    }
    if job.passes.hoist_props {
        stats.static_props = hoist::hoist_static_props(&mut parsed, job.min_savings_bytes);
    }
    if job.passes.fn_dedup {
        stats.dedup = fn_dedup::dedup_functions(&mut parsed, job.min_savings_bytes);
    }

    // properties run LAST: SWC's compress inlines const variables into
    // computed member expressions (`cfg[key]` -> `cfg["endpoint"]`), and
    // the waterfall must see the resulting string-keyed sites so object
    // keys and all accesses are renamed consistently
    if job.passes.properties {
        let sites = collect::collect_sites(&parsed);
        let classified = classify::classify(&sites, &job.retain, job.seed);
        stats.decisions = classified.decisions.clone();
        rewrite::rewrite_programs(&mut parsed, &classified);
    }

    let mut out = Vec::with_capacity(parsed.bundles.len());
    for bundle in &parsed.bundles {
        out.push((
            bundle.name.clone(),
            parse::emit_program(&bundle.program, &bundle.cm, job.minify)?,
        ));
    }
    Ok((out, stats))
}
