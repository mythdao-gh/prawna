// High-level packer and multithreaded optimizer, ported from Roadroller
// 2.1.0 (MIT, Kang Seonghoon) with the search parallelized via rayon.
// See NOTICE.md.

use crate::do_pack::{do_pack, PackOptions, Packed};
use crate::model::DYN_MODEL_QUOTES;
use crate::prep::{prepare_js, prepare_text, PreparedJs, PreparedText};
use std::collections::HashMap;
use std::sync::{Arc, Mutex};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum InputType {
    Js,
    Text,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum InputAction {
    Eval,
    Write,
    Console,
    Return,
}

impl InputAction {
    pub fn as_str(&self) -> &'static str {
        match self {
            InputAction::Eval => "eval",
            InputAction::Write => "write",
            InputAction::Console => "console",
            InputAction::Return => "return",
        }
    }
}

pub struct Packer {
    pub options: PackOptions,
    input_type: InputType,
    input_action: InputAction,
    data: String,
}

impl Packer {
    /// This version supports exactly one JS or text input, like upstream 2.1.
    pub fn new(
        data: String,
        input_type: InputType,
        input_action: InputAction,
        mut options: PackOptions,
    ) -> Self {
        match (input_type, input_action) {
            (InputType::Js, InputAction::Eval)
            | (InputType::Js, InputAction::Return)
            | (InputType::Js, InputAction::Console)
            | (InputType::Text, InputAction::Write)
            | (InputType::Text, InputAction::Console)
            | (InputType::Text, InputAction::Return) => {}
            _ => panic!("Packer: unsupported type/action combination"),
        }
        if input_type == InputType::Text && options.dynamic_models == DYN_MODEL_QUOTES {
            // dynamic models default on only for JS inputs
            options.dynamic_models = 0;
        }
        Packer {
            options,
            input_type,
            input_action,
            data,
        }
    }

    fn prepared(&self) -> (PreparedText, PreparedJs) {
        match self.input_type {
            InputType::Js => (
                prepare_text(&[]),
                prepare_js(
                    std::slice::from_ref(&self.data),
                    self.options.dynamic_models & DYN_MODEL_QUOTES != 0,
                    self.options.num_abbreviations,
                ),
            ),
            InputType::Text => (
                prepare_text(std::slice::from_ref(&self.data)),
                prepare_js(&[], false, 0),
            ),
        }
    }

    /// Memory usage of the decompressor in MB, matching upstream's getter.
    pub fn memory_usage_mb(&self) -> f64 {
        let model_opts = crate::model::ModelOptions {
            in_bits: 7,
            out_bits: 6,
            precision: self.options.precision,
            model_max_count: self.options.model_max_count,
            model_recip_base_count: self.options.model_recip_base_count,
            recip_learning_rate: self.options.recip_learning_rate,
            context_bits: 0,
            sparse_selectors: self.options.sparse_selectors.clone(),
            model_quotes: false,
        };
        let context_bits = self.options.context_bits.unwrap_or_else(|| {
            crate::model::context_bits_from_max_memory(&model_opts, self.options.max_memory_mb)
        });
        let (_, _, num_contexts) = crate::ans::approximate_with_two_sig_digits(
            (self.options.sparse_selectors.len() as u64) << context_bits,
        );
        let bytes_per_context = crate::model::prediction_bytes_per_context(self.options.precision)
            + crate::model::count_bytes_per_context(self.options.model_max_count);
        num_contexts as f64 * bytes_per_context as f64 / 1048576.0
    }

    pub fn make_decoder(&self) -> Packed {
        let (prepared_text, prepared_js) = self.prepared();
        do_pack(
            &prepared_text,
            &prepared_js,
            self.input_action.as_str(),
            &self.options,
        )
    }
}

/// Per-parameter overrides applied on top of the base options during search.
#[derive(Debug, Clone, Default)]
pub struct SearchPoint {
    pub model_recip_base_count: Option<u32>,
    pub model_max_count: Option<u32>,
    pub dynamic_models: Option<u32>,
    pub num_abbreviations: Option<usize>,
    pub sparse_selectors: Option<Vec<u32>>,
    pub precision: Option<u32>,
    pub recip_learning_rate: Option<f64>,
}

impl SearchPoint {
    pub fn apply_owned(self, base: PackOptions) -> PackOptions {
        self.apply(&base)
    }

    fn apply(&self, base: &PackOptions) -> PackOptions {
        let mut o = base.clone();
        if let Some(v) = self.model_recip_base_count {
            o.model_recip_base_count = v;
        }
        if let Some(v) = self.model_max_count {
            o.model_max_count = v;
        }
        if let Some(v) = self.dynamic_models {
            o.dynamic_models = v;
        }
        if let Some(v) = self.num_abbreviations {
            o.num_abbreviations = v;
        }
        if let Some(v) = &self.sparse_selectors {
            o.sparse_selectors = v.clone();
        }
        if let Some(v) = self.precision {
            o.precision = v;
        }
        if let Some(v) = self.recip_learning_rate {
            o.recip_learning_rate = v;
        }
        o
    }

    /// Owned variant used to fold the search result back into packer options.
    pub fn apply_to(&self, base: &PackOptions) -> PackOptions {
        self.apply(base)
    }
}

#[derive(Debug, Clone)]
pub struct SearchProgress {
    pub pass: String,
    pub current_size: usize,
    pub best_size: usize,
}

pub struct OptimizeResult {
    pub best: SearchPoint,
    pub best_size: usize,
    pub elapsed: std::time::Duration,
}

/// Deterministic PRNG (xorshift64*) so search results are reproducible
/// across machines and runs; upstream uses Math.random().
struct Rng(u64);

impl Rng {
    fn next_u32(&mut self) -> u32 {
        let mut x = self.0;
        x ^= x >> 12;
        x ^= x << 25;
        x ^= x >> 27;
        self.0 = x;
        (x.wrapping_mul(0x2545F4914F6CDD1D) >> 32) as u32
    }

    fn gen_f64(&mut self) -> f64 {
        (self.next_u32() as f64) / (u32::MAX as f64 + 1.0)
    }

    fn below(&mut self, n: u32) -> u32 {
        self.next_u32() % n
    }
}

const AUTO_SELECTOR_LIMIT: u32 = 512;

/// The search evaluates each parameter's candidate values with rayon and
/// keeps the best by estimated size. Evaluation order differs from upstream's
/// sequential search, but the level-1 candidate set is identical, and the
/// winner is chosen by the same metric.
pub fn optimize(
    packer: &mut Packer,
    level: u32,
    seed: u64,
    progress: impl FnMut(SearchProgress),
) -> OptimizeResult {
    let start = std::time::Instant::now();
    let level = level.max(1);
    optimize_flat(
        &packer.options.clone(),
        packer.input_type,
        packer.input_action,
        &packer.data.clone(),
        level,
        seed,
        start,
        &mut progress_fn(progress),
    )
}

fn progress_fn(mut f: impl FnMut(SearchProgress)) -> impl FnMut(SearchProgress) {
    move |p| f(p)
}

/// Flat optimizer: every pass enumerates candidate points, then rayon
/// evaluates them concurrently. Evaluation order differs from upstream's
/// sequential search, but the candidate set (level 1) is identical, and
/// the best point by estimated size is the same.
fn optimize_flat(
    base_options: &PackOptions,
    input_type: InputType,
    action: InputAction,
    data: &str,
    level: u32,
    seed: u64,
    start: std::time::Instant,
    progress: &mut dyn FnMut(SearchProgress),
) -> OptimizeResult {
    use rayon::prelude::*;

    let prepared_cache: Mutex<HashMap<(u32, usize), Arc<(PreparedText, PreparedJs)>>> =
        Mutex::new(HashMap::new());
    let prepared_for = |opts: &PackOptions| -> Arc<(PreparedText, PreparedJs)> {
        let key = (opts.dynamic_models, opts.num_abbreviations);
        let mut cache = prepared_cache.lock().unwrap();
        cache
            .entry(key)
            .or_insert_with(|| {
                Arc::new(match input_type {
                    InputType::Js => (
                        prepare_text(&[]),
                        prepare_js(
                            &[data.to_string()],
                            opts.dynamic_models & DYN_MODEL_QUOTES != 0,
                            opts.num_abbreviations,
                        ),
                    ),
                    InputType::Text => {
                        (prepare_text(&[data.to_string()]), prepare_js(&[], false, 0))
                    }
                })
            })
            .clone()
    };

    let calculate_size = |point: &SearchPoint| -> usize {
        let opts = point.apply(base_options);
        let prepared = prepared_for(&opts);
        let packed = do_pack(&prepared.0, &prepared.1, action.as_str(), &opts);
        packed.estimate_length()
    };

    let eval_pass = |pass: &str,
                     points: Vec<SearchPoint>,
                     progress: &mut dyn FnMut(SearchProgress)|
     -> Vec<(usize, SearchPoint)> {
        let sizes: Vec<usize> = points.par_iter().map(&calculate_size).collect();
        let mut best_so_far = usize::MAX;
        points
            .into_iter()
            .zip(sizes)
            .map(|(p, size)| {
                best_so_far = best_so_far.min(size);
                progress(SearchProgress {
                    pass: pass.to_string(),
                    current_size: size,
                    best_size: best_so_far,
                });
                (size, p)
            })
            .collect()
    };

    let mut best = SearchPoint::default();
    let mut best_size = calculate_size(&best);
    progress(SearchProgress {
        pass: "initial".into(),
        current_size: best_size,
        best_size,
    });

    // modelRecipBaseCount: exp search in [1, 1000], manual [10, 20, 50, 100]
    let mut candidates: Vec<u64> = vec![10, 20, 50, 100];
    if level > 1 {
        candidates.extend(exp_search_range(1, 1000));
    }
    candidates.sort_unstable();
    candidates.dedup();
    let results = eval_pass(
        "modelRecipBaseCount",
        candidates
            .into_iter()
            .map(|i| SearchPoint {
                model_recip_base_count: Some(i as u32),
                ..best.clone()
            })
            .collect(),
        progress,
    );
    for (size, p) in results {
        if size < best_size {
            best = p;
            best_size = size;
        }
    }

    // modelMaxCount: exp search in [1, 32767], manual [4, 5, 6]
    let mut candidates: Vec<u64> = vec![4, 5, 6];
    if level > 1 {
        candidates.extend(exp_search_range(1, 32767));
    }
    candidates.sort_unstable();
    candidates.dedup();
    let results = eval_pass(
        "modelMaxCount",
        candidates
            .into_iter()
            .map(|i| SearchPoint {
                model_max_count: Some(i as u32),
                ..best.clone()
            })
            .collect(),
        progress,
    );
    for (size, p) in results {
        if size < best_size {
            best = p;
            best_size = size;
        }
    }
    if best.model_max_count == Some(base_options.model_max_count) {
        best.model_max_count = None;
    }

    // dynamicModels
    let results = eval_pass(
        "dynamicModels",
        (0..2)
            .map(|i| SearchPoint {
                dynamic_models: Some(i),
                ..best.clone()
            })
            .collect(),
        progress,
    );
    for (size, p) in results {
        if size < best_size {
            best = p;
            best_size = size;
        }
    }
    if best.dynamic_models == Some(base_options.dynamic_models) {
        best.dynamic_models = None;
    }

    // numAbbreviations: linear search in [0, maxAbbreviations]
    let max_abbreviations = {
        let opts = best.apply(base_options);
        let prepared = prepared_for(&opts);
        prepared.1.max_abbreviations
    };
    let mut candidates: Vec<u64> = vec![0, 16, 32, 64];
    if level > 1 {
        candidates.extend(linear_search_range(0, max_abbreviations as u64));
    }
    candidates.retain(|&i| i <= max_abbreviations as u64);
    candidates.sort_unstable();
    candidates.dedup();
    let results = eval_pass(
        "numAbbreviations",
        candidates
            .into_iter()
            .map(|i| SearchPoint {
                num_abbreviations: Some(i as usize),
                ..best.clone()
            })
            .collect(),
        progress,
    );
    for (size, p) in results {
        if size < best_size {
            best = p;
            best_size = size;
        }
    }
    if best.num_abbreviations == Some(base_options.num_abbreviations) {
        best.num_abbreviations = None;
    }

    // sparseSelectors: simulated annealing. Single chain: parallel chains
    // (tried 2026-12-02) multiplied wall time ~40x for ~6% smaller output on
    // the fixture — not worth it. Sequential; pooling covers the alloc cost.
    let target_temperature = if level >= 2 { 0.1f64 } else { 0.9 };
    {
        let mut rng = Rng(seed | 1);
        let mut current = base_options.sparse_selectors.clone();
        let mut current_size = best_size;
        let mut temperature = 1.0f64;
        while temperature > target_temperature {
            let mut next = current.clone();
            let mut added;
            loop {
                added = rng.below(AUTO_SELECTOR_LIMIT);
                if !next.contains(&added) {
                    break;
                }
            }
            let idx = rng.below(next.len() as u32) as usize;
            next[idx] = added;
            next.sort_unstable();

            let point = SearchPoint {
                sparse_selectors: Some(next.clone()),
                ..best.clone()
            };
            let next_size = calculate_size(&point);
            let rejected = ((current_size as f64 - next_size as f64) / (6.0 * temperature)).exp()
                < rng.gen_f64();
            progress(SearchProgress {
                pass: "sparseSelectors".into(),
                current_size: next_size,
                best_size,
            });
            if next_size < best_size {
                best = point.clone();
                best_size = next_size;
            }
            if !rejected {
                current = next;
                current_size = next_size;
            }
            temperature *= 0.99;
        }
    }

    // precision: linear search in [1, 21]
    let mut candidates: Vec<u64> = vec![12, 14, 16];
    if level > 1 {
        candidates.extend(1..=21);
    }
    candidates.sort_unstable();
    candidates.dedup();
    let results = eval_pass(
        "precision",
        candidates
            .into_iter()
            .map(|i| SearchPoint {
                precision: Some(i as u32),
                ..best.clone()
            })
            .collect(),
        progress,
    );
    for (size, p) in results {
        if size < best_size {
            best = p;
            best_size = size;
        }
    }
    if best.precision == Some(base_options.precision) {
        best.precision = None;
    }

    // recipLearningRate: exp search in [1, 99999]
    let mut candidates: Vec<u64> = vec![500, 750, 1000, 1250, 1500];
    if level > 1 {
        candidates.extend(exp_search_range(1, 99999));
    }
    candidates.sort_unstable();
    candidates.dedup();
    let results = eval_pass(
        "recipLearningRate",
        candidates
            .into_iter()
            .map(|i| SearchPoint {
                recip_learning_rate: Some(i as f64),
                ..best.clone()
            })
            .collect(),
        progress,
    );
    for (size, p) in results {
        if size < best_size {
            best = p;
            best_size = size;
        }
    }
    if best.recip_learning_rate.map(|v| v as u64) == Some(base_options.recip_learning_rate as u64) {
        best.recip_learning_rate = None;
    }

    OptimizeResult {
        best,
        best_size,
        elapsed: start.elapsed(),
    }
}

/// Geometric (sqrt-midpoint) sweep approximation of upstream's ternary
/// search: a fixed set of geometrically-spaced probes over [lo, hi].
fn exp_search_range(lo: u64, hi: u64) -> Vec<u64> {
    let mut out = Vec::new();
    if lo >= hi {
        return out;
    }
    let lo_f = (lo as f64).ln();
    let hi_f = (hi as f64).ln();
    let steps = 12;
    for i in 0..=steps {
        let v = (lo_f + (hi_f - lo_f) * i as f64 / steps as f64)
            .exp()
            .round() as u64;
        if v >= lo && v <= hi {
            out.push(v);
        }
    }
    out
}

fn linear_search_range(lo: u64, hi: u64) -> Vec<u64> {
    let mut out = Vec::new();
    if lo >= hi {
        return vec![lo];
    }
    let steps = 16.min(hi - lo);
    for i in 0..=steps {
        out.push(lo + (hi - lo) * i / steps);
    }
    out
}
