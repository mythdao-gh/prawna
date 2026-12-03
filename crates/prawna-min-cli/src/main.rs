// prawna-min CLI.

use anyhow::{Context, Result};
use clap::Parser;
use prawna_min::{Job, Passes, RetainSet, minify_job};
use std::io::Write;

#[derive(Parser, Debug)]
#[command(name = "prawna-min", about = "Aggressive JS minifier (prawna Phase 2)")]
struct Cli {
    /// Input JS files (one or more bundles, in dependency order)
    inputs: Vec<String>,

    /// Output directory (defaults to stdout for a single input)
    #[arg(short = 'o', long)]
    out_dir: Option<String>,

    /// Disable a pass (repeatable, comma-separated): properties, swc-minify,
    /// hoist-props, fn-dedup, pure-calls
    #[arg(long = "no", value_delimiter = ',')]
    disabled: Vec<String>,

    /// Retain this property verbatim (repeatable), in addition to builtins
    #[arg(long = "retain")]
    retain: Vec<String>,

    /// Do not retain ECMAScript builtins
    #[arg(long = "no-builtins")]
    no_builtins: bool,

    /// Minimum estimated byte savings for a hoisting/dedup rewrite
    #[arg(long = "min-savings", default_value = "0")]
    min_savings: usize,

    /// Pretty-print output instead of compact
    #[arg(long)]
    pretty: bool,

    /// Write per-property decisions and stats as JSON to this path
    #[arg(long)]
    report: Option<String>,

    /// RNG seed (deterministic output)
    #[arg(long, default_value = "0")]
    seed: u64,
}

fn main() -> Result<()> {
    let cli = Cli::parse();
    anyhow::ensure!(!cli.inputs.is_empty(), "at least one input is required");

    let mut passes = Passes::default();
    for name in &cli.disabled {
        match name.as_str() {
            "properties" => passes.properties = false,
            "swc-minify" => passes.swc_minify = false,
            "hoist-props" => passes.hoist_props = false,
            "fn-dedup" => passes.fn_dedup = false,
            "pure-calls" => passes.pure_calls = false,
            other => anyhow::bail!("unknown pass: {other}"),
        }
    }

    let mut retain = RetainSet::names(cli.retain.iter().cloned());
    if cli.no_builtins {
        retain = retain.without_builtins();
    }

    let mut bundles = Vec::new();
    for path in &cli.inputs {
        let source = if path == "-" {
            let mut buf = String::new();
            std::io::Read::read_to_string(&mut std::io::stdin(), &mut buf)
                .context("reading stdin")?;
            buf
        } else {
            std::fs::read_to_string(path).with_context(|| format!("reading {path}"))?
        };
        bundles.push((path.clone(), source));
    }

    let job = Job {
        bundles,
        retain,
        seed: cli.seed,
        passes,
        min_savings_bytes: cli.min_savings,
        minify: !cli.pretty,
    };

    let (out, stats) = minify_job(&job)?;

    if let Some(dir) = &cli.out_dir {
        std::fs::create_dir_all(dir)?;
        for (name, source) in &out {
            let file = std::path::Path::new(dir).join(
                std::path::Path::new(name)
                    .file_name()
                    .unwrap_or_else(|| std::ffi::OsStr::new("bundle.js")),
            );
            std::fs::write(&file, source).with_context(|| format!("writing {file:?}"))?;
        }
    } else if out.len() == 1 {
        std::io::stdout().write_all(out[0].1.as_bytes())?;
        std::io::stdout().write_all(b"\n")?;
    } else {
        for (name, source) in &out {
            println!("// === {name} ===");
            println!("{source}");
        }
    }

    if let Some(report) = &cli.report {
        let json = serde_json::json!({
            "decisions": stats.decisions,
            "dedup": { "merged": stats.dedup.merged, "bytesSaved": stats.dedup.bytes_saved },
            "pureCalls": {
                "hoisted": stats.pure_calls.pure_calls_hoisted,
                "bytesSaved": stats.pure_calls.bytes_saved,
            },
            "staticProps": {
                "hoisted": stats.static_props.prop_reads_hoisted,
                "bytesSaved": stats.static_props.bytes_saved,
            },
        });
        std::fs::write(report, serde_json::to_string_pretty(&json)?)?;
    }

    let in_bytes: usize = job.bundles.iter().map(|(_, s)| s.len()).sum();
    let out_bytes: usize = out.iter().map(|(_, s)| s.len()).sum();
    eprintln!(
        "input {} B -> output {} B ({:.1}%) | props decided {} | dedup {} | pure {} | static {}",
        in_bytes,
        out_bytes,
        100.0 * out_bytes as f64 / in_bytes.max(1) as f64,
        stats.decisions.len(),
        stats.dedup.merged,
        stats.pure_calls.pure_calls_hoisted,
        stats.static_props.prop_reads_hoisted,
    );

    Ok(())
}
