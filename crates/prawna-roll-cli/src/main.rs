// prawna-roll CLI: Roadroller-compatible frontend for the Rust port.

use anyhow::{bail, Context, Result};
use clap::Parser;
use prawna_roll::{
    optimize, InputAction, InputType, PackOptions, Packer, SearchProgress,
};
use std::io::{Read, Write};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;
use std::time::Instant;

#[derive(Parser, Debug)]
#[command(
    name = "prawna-roll",
    about = "Rust port of Roadroller: flattens your JS demo"
)]
struct Cli {
    /// Input path ("-" for stdin)
    input: String,

    /// Output path ("-" for stdout)
    #[arg(short = 'o', long, default_value = "-")]
    output_file: String,

    /// Input type: js or text
    #[arg(short = 't', long = "type")]
    input_type: Option<String>,

    /// Input action: eval, write, console, return
    #[arg(short = 'a', long = "action")]
    action: Option<String>,

    /// Optimization effort: 0, 1, or 2
    #[arg(short = 'O', long = "optimize", default_value = "1")]
    optimize: u32,

    /// Maximum memory usage in MB
    #[arg(short = 'M', long = "max-memory", default_value = "150")]
    max_memory_mb: u64,

    /// Context model precision bits
    #[arg(short = 'p', long = "precision")]
    precision: Option<u32>,

    /// Number of context models (dense selectors) used
    #[arg(short = 'S', long = "sparse-selectors")]
    sparse_selectors: Option<String>,

    /// Context model max count
    #[arg(short = 'c', long = "model-max-count")]
    model_max_count: Option<u32>,

    /// Context model reciprocal base count
    #[arg(short = 'b', long = "model-recip-base-count")]
    model_recip_base_count: Option<u32>,

    /// Reciprocal learning rate of the context mixer
    #[arg(short = 'l', long = "recip-learning-rate")]
    recip_learning_rate: Option<f64>,

    /// Explicit context bits
    #[arg(short = 'C', long = "context-bits")]
    context_bits: Option<u32>,

    /// Number of identifier abbreviations
    #[arg(short = 'A', long = "num-abbreviations")]
    num_abbreviations: Option<usize>,

    /// Dynamic model flags
    #[arg(short = 'D', long = "dynamic-models")]
    dynamic_models: Option<u32>,

    /// Leave output variables free (for embedding)
    #[arg(long = "allow-free-vars")]
    allow_free_vars: bool,

    /// RNG seed for the search (deterministic output)
    #[arg(long = "seed", default_value = "0x5eed")]
    seed: String,

    /// Quiet: no progress output
    #[arg(short = 'q', long)]
    quiet: bool,

    /// Compare against a JS roadroller output file (size + speed)
    #[arg(long = "compare-js")]
    compare_js: Option<String>,
}

fn main() -> Result<()> {
    let cli = Cli::parse();

    let seed = if let Some(hex) = cli.seed.strip_prefix("0x") {
        u64::from_str_radix(hex, 16).context("invalid --seed")?
    } else {
        cli.seed.parse::<u64>().context("invalid --seed")?
    };

    let data = if cli.input == "-" {
        let mut buf = String::new();
        std::io::stdin().read_to_string(&mut buf)?;
        buf
    } else {
        std::fs::read_to_string(&cli.input).with_context(|| format!("reading {}", cli.input))?
    };

    let input_type = match cli.input_type.as_deref() {
        Some("js") => InputType::Js,
        Some("text") => InputType::Text,
        Some(other) => bail!("unknown input type: {}", other),
        None => {
            if cli.input.ends_with(".txt") {
                InputType::Text
            } else {
                InputType::Js
            }
        }
    };

    let action = match cli.action.as_deref() {
        Some("eval") => InputAction::Eval,
        Some("write") => InputAction::Write,
        Some("console") => InputAction::Console,
        Some("return") => InputAction::Return,
        Some(other) => bail!("unknown input action: {}", other),
        None => match input_type {
            InputType::Js => InputAction::Eval,
            InputType::Text => InputAction::Write,
        },
    };

    let mut options = PackOptions {
        max_memory_mb: cli.max_memory_mb,
        allow_free_vars: cli.allow_free_vars,
        ..Default::default()
    };
    if let Some(v) = cli.precision {
        options.precision = v;
    }
    if let Some(v) = &cli.sparse_selectors {
        options.sparse_selectors = v
            .split(',')
            .map(|s| s.trim().parse::<u32>())
            .collect::<Result<Vec<_>, _>>()
            .context("invalid --sparse-selectors")?;
        options.sparse_selectors.sort_unstable();
    }
    if let Some(v) = cli.model_max_count {
        options.model_max_count = v;
    }
    if let Some(v) = cli.model_recip_base_count {
        options.model_recip_base_count = v;
    }
    if let Some(v) = cli.recip_learning_rate {
        options.recip_learning_rate = v;
    }
    if let Some(v) = cli.context_bits {
        options.context_bits = Some(v);
    }
    if let Some(v) = cli.num_abbreviations {
        options.num_abbreviations = v;
    }
    if let Some(v) = cli.dynamic_models {
        options.dynamic_models = v;
    }

    let start = Instant::now();
    let mut packer = Packer::new(data.clone(), input_type, action, options);

    let eval_count = Arc::new(AtomicUsize::new(0));
    let progress = {
        let eval_count = Arc::clone(&eval_count);
        let quiet = cli.quiet;
        move |p: SearchProgress| {
            let n = eval_count.fetch_add(1, Ordering::Relaxed) + 1;
            if !quiet && n.is_multiple_of(50) {
                eprint!(
                    "\r\x1b[K[{}] evaluated {}, best {}",
                    p.pass, n, p.best_size
                );
                let _ = std::io::stderr().flush();
            }
        }
    };

    if cli.optimize > 0 {
        let result = optimize(&mut packer, cli.optimize, seed, progress);
        if !cli.quiet {
            eprintln!(
                "\r\x1b[Koptimization done in {:.1}s: best size {} ({} evaluations)",
                result.elapsed.as_secs_f64(),
                result.best_size,
                eval_count.load(Ordering::Relaxed)
            );
        }
        packer.options = result.best.apply_owned(packer.options);
    }

    let packed = packer.make_decoder();
    let output = packed.to_output();

    if cli.output_file == "-" {
        std::io::stdout().write_all(output.as_bytes())?;
    } else {
        std::fs::write(&cli.output_file, output.as_bytes())
            .with_context(|| format!("writing {}", cli.output_file))?;
    }

    if !cli.quiet {
        eprintln!(
            "input {} B -> output {} B ({:.1}% of input) in {:.1}s",
            data.len(),
            output.len(),
            100.0 * output.len() as f64 / data.len().max(1) as f64,
            start.elapsed().as_secs_f64()
        );
        if let Some(js_path) = &cli.compare_js {
            let js_size = std::fs::metadata(js_path)
                .with_context(|| format!("reading {}", js_path))?
                .len();
            eprintln!(
                "js roadroller output: {} B ({:+.1}% vs this port)",
                js_size,
                100.0 * (output.len() as f64 - js_size as f64) / js_size as f64
            );
        }
    }

    Ok(())
}
