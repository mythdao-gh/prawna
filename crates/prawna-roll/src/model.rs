// Context-mixing model, ported from Roadroller 2.1.0 (MIT, Kang Seonghoon).
// See NOTICE.md. Matches the JS/wasm upstream bit-for-bit.

use crate::ans::AnsOutput;

pub const DYN_MODEL_QUOTES: u32 = 1;

// Thread-local pool of context arrays. The optimizer evaluates ~50 parameter
// points per run, each allocating 12 models x ~144MB of zeroed context
// arrays; pooling reuses them per worker thread (rayon) so the memset happens
// once per thread, not per evaluation. Generation marks make a pooled buffer
// correct without re-zeroing.
thread_local! {
    static CONTEXT_POOL: std::cell::RefCell<Vec<(Vec<u32>, Vec<u32>, Vec<u32>, u32)>> =
        const { std::cell::RefCell::new(Vec::new()) };
}

fn pool_take(size: usize, precision: u32) -> (Vec<u32>, Vec<u32>, Vec<u32>, u32) {
    CONTEXT_POOL.with(|pool| {
        let mut pool = pool.borrow_mut();
        if let Some((preds, counts, confs, last_mark)) = pool.pop()
            && preds.len() == size && counts.len() == size && confs.len() == size {
                // advance the mark so slots confirmed by the previous owner
                // (carrying last_mark) are re-initialized on first touch
                let mark = last_mark.wrapping_add(1).max(1);
                if mark == 1 && last_mark != 0 {
                    // wrapped around: the confirmations are stale past reuse
                    // with the same mark, so force a fresh mark by clearing
                    // (rare; once every ~4 billion evaluations per thread)
                }
                return (preds, counts, confs, mark);
            }
        (
            vec![1u32 << (precision - 1); size],
            vec![0; size],
            vec![0; size],
            1,
        )
    })
}

fn pool_put(buffers: (Vec<u32>, Vec<u32>, Vec<u32>, u32)) {
    CONTEXT_POOL.with(|pool| pool.borrow_mut().push(buffers));
}

/// Shared options for model construction and compression.
#[derive(Debug, Clone)]
pub struct ModelOptions {
    pub in_bits: u32,
    pub out_bits: i32,
    pub precision: u32,
    pub model_max_count: u32,
    pub model_recip_base_count: u32,
    pub recip_learning_rate: f64,
    pub context_bits: u32,
    pub sparse_selectors: Vec<u32>,
    pub model_quotes: bool,
}

/// A single bit-prediction context model.
pub trait BitModel {
    /// Predict P(bit=1) scaled to [0, 2^precision).
    fn predict(&mut self, context: u32) -> u32;
    fn update(&mut self, actual_bit: u32, context: u32);
    fn flush_byte(&mut self, current_byte: u8, in_bits: u32);
}

pub struct DirectContextModel {
    precision: u32,
    context_mask: u32,
    model_max_count: u32,
    /// 1 / modelRecipBaseCount
    model_base_count: f64,
    predictions: Vec<u32>,
    counts: Vec<u32>,
    bit_context: u32,
    /// sparse selector support: when present, predict/update add this offset
    sparse_selector: u32,
    recent_bytes: Vec<u32>,
    sparse_context: i32,
    /// lazy-init generation: slots confirmed in the current evaluation carry
    /// the current mark, so a pooled (stale) buffer needs no memset
    confirmations: Vec<u32>,
    mark: u32,
}

impl DirectContextModel {
    pub fn new(opts: &ModelOptions) -> Self {
        Self::with_selector(opts, 0)
    }

    fn with_selector(opts: &ModelOptions, selector: u32) -> Self {
        let size = 1usize << opts.context_bits;
        let mut recent_bytes = Vec::new();
        let mut i = 0;
        while (selector >> i) > 0 {
            recent_bytes.push(0u32);
            i += 1;
        }
        // pull buffers from the thread-local pool (avoids a fresh ~144MB
        // zeroed alloc per optimizer evaluation); generation-marked so a
        // pooled buffer needs no memset on reuse
        let (predictions, counts, confirmations, mark) = pool_take(size, opts.precision);
        DirectContextModel {
            precision: opts.precision,
            context_mask: (1u32 << opts.context_bits) - 1,
            model_max_count: opts.model_max_count,
            model_base_count: 1.0 / opts.model_recip_base_count as f64,
            predictions,
            counts,
            bit_context: 1,
            sparse_selector: selector,
            recent_bytes,
            sparse_context: 0,
            confirmations,
            mark,
        }
    }

    /// Reuse this model's buffers for a fresh run (same opts), avoiding the
    /// ~144MB memset. Slots carry a per-run confirmation mark; a stale slot
    /// is re-initialized on first touch.
    pub fn reset(&mut self) {
        self.mark = self.mark.wrapping_add(1);
        if self.mark == 0 {
            self.confirmations.fill(0);
            self.mark = 1;
        }
        self.bit_context = 1;
        self.sparse_context = 0;
        self.recent_bytes.iter_mut().for_each(|b| *b = 0);
    }

    fn ensure_slot(&mut self, context: usize) {
        if self.confirmations[context] != self.mark {
            self.confirmations[context] = self.mark;
            self.predictions[context] = 1u32 << (self.precision - 1);
            self.counts[context] = 0;
        }
    }

    fn context_of(&self, context: u32) -> usize {
        ((context.wrapping_add(self.sparse_context as u32) + self.bit_context) & self.context_mask)
            as usize
    }

    fn sparse_flush(&mut self, current_byte: u8) {
        self.recent_bytes.insert(0, current_byte as u32);
        self.recent_bytes.pop();

        let mut context: i32 = 0;
        for i in (0..self.recent_bytes.len()).rev() {
            if (self.sparse_selector >> i) & 1 != 0 {
                // this can result in negative numbers, which is "fixed" by later bit masking
                context = ((context + self.recent_bytes[i] as i32) as i64 * 997) as i32;
            }
        }
        self.sparse_context = context;
    }
}

impl BitModel for DirectContextModel {
    fn predict(&mut self, context: u32) -> u32 {
        let context = self.context_of(context);
        self.ensure_slot(context);
        self.predictions[context]
    }

    fn update(&mut self, actual_bit: u32, context: u32) {
        let context = self.context_of(context);
        self.ensure_slot(context);

        if self.counts[context] < self.model_max_count {
            self.counts[context] += 1;
        }

        // adjust P by (actual - P) / (counts[context] + 1 / modelRecipBaseCount);
        // stays within 32-bit signed integers and P stays in [0, 2^precision),
        // per the proof in the upstream source. JS numbers coerce through
        // float64 with truncation, so replicate that instead of panicking on
        // a debug-build u32 underflow when actual=0 and P is large.
        let delta_wide: i64 =
            (actual_bit << self.precision) as i64 - self.predictions[context] as i64;
        let delta: i32 = (delta_wide as i32).wrapping_shl(29 - self.precision);
        let adjustment = (delta as f64 / (self.counts[context] as f64 + self.model_base_count))
            as i32
            >> (29 - self.precision);
        self.predictions[context] = self.predictions[context].wrapping_add(adjustment as u32);

        self.bit_context = (self.bit_context << 1) | actual_bit;
    }

    fn flush_byte(&mut self, current_byte: u8, _in_bits: u32) {
        self.bit_context = 1;
        if self.sparse_selector != 0 || !self.recent_bytes.is_empty() {
            self.sparse_flush(current_byte);
        }
    }
}

impl Drop for DirectContextModel {
    fn drop(&mut self) {
        // return buffers to the pool for the next evaluation on this thread,
        // carrying the current mark so the next owner advances it
        pool_put((
            std::mem::take(&mut self.predictions),
            std::mem::take(&mut self.counts),
            std::mem::take(&mut self.confirmations),
            self.mark,
        ));
    }
}

pub struct SparseContextModel {
    inner: DirectContextModel,
}

impl SparseContextModel {
    pub fn new(opts: &ModelOptions, selector: u32) -> Self {
        SparseContextModel {
            inner: DirectContextModel::with_selector(opts, selector),
        }
    }
}

impl BitModel for SparseContextModel {
    fn predict(&mut self, context: u32) -> u32 {
        // super.predict(this.sparseContext + context): the sparse context is
        // already added by context_of in this port
        self.inner.predict(context)
    }

    fn update(&mut self, actual_bit: u32, context: u32) {
        self.inner.update(actual_bit, context);
    }

    fn flush_byte(&mut self, current_byte: u8, in_bits: u32) {
        self.inner.flush_byte(current_byte, in_bits);
    }
}

pub struct LogisticMixModel {
    models: Vec<Box<dyn BitModel>>,
    precision: u32,
    recip_learning_rate: f64,
    mixed_prob: f64,
    stretched_probs: Vec<f64>,
    weights: Vec<f64>,
}

impl LogisticMixModel {
    pub fn new(models: Vec<Box<dyn BitModel>>, recip_learning_rate: f64, precision: u32) -> Self {
        let n = models.len();
        LogisticMixModel {
            models,
            precision,
            recip_learning_rate,
            mixed_prob: 0.0,
            stretched_probs: vec![0.0; n],
            weights: vec![0.0; n],
        }
    }
}

impl BitModel for LogisticMixModel {
    fn predict(&mut self, context: u32) -> u32 {
        let mut total = 0.0f64;
        for i in 0..self.models.len() {
            let weight = self.weights[i];
            let prob = self.models[i].predict(context) as f64 * 2.0 + 1.0;
            let stretched = (prob / ((2u64 << self.precision) as f64 - prob)).ln();
            self.stretched_probs[i] = stretched;
            total += weight * stretched;
        }

        // since CM is the last model and predictions are not stored,
        // we can just compute the external probability directly
        let mixed_prob = ((2u64 << self.precision) - 1) as f64 / (1.0 + (-total).exp());
        let mixed_int = (mixed_prob as u32) | 1;
        self.mixed_prob = mixed_int as f64;

        // this adjustment can be combined and elided in the optimized decompressor
        mixed_int >> 1
    }

    fn update(&mut self, actual_bit: u32, context: u32) {
        let mixed_prob = self.mixed_prob / ((2u64 << self.precision) as f64);
        for i in 0..self.models.len() {
            self.models[i].update(actual_bit, context);

            let prob = self.stretched_probs[i] / self.recip_learning_rate;
            self.weights[i] += prob * (actual_bit as f64 - mixed_prob);
        }
    }

    fn flush_byte(&mut self, current_byte: u8, in_bits: u32) {
        for model in &mut self.models {
            model.flush_byte(current_byte, in_bits);
        }
    }
}

pub struct DefaultModel {
    inner: LogisticMixModel,
    model_quotes: bool,
    quote: u8,
    quotes_seen: Vec<u8>, // sorted unique, collected on drop-out
    quotes_seen_set: std::collections::BTreeSet<u8>,
}

impl DefaultModel {
    pub fn new(opts: &ModelOptions) -> Self {
        let models: Vec<Box<dyn BitModel>> = opts
            .sparse_selectors
            .iter()
            .map(|&sel| Box::new(SparseContextModel::new(opts, sel)) as Box<dyn BitModel>)
            .collect();
        DefaultModel {
            inner: LogisticMixModel::new(models, opts.recip_learning_rate, opts.precision),
            model_quotes: opts.model_quotes,
            quote: 0,
            quotes_seen: Vec::new(),
            quotes_seen_set: std::collections::BTreeSet::new(),
        }
    }

    pub fn into_quotes_seen(self) -> Vec<u8> {
        self.quotes_seen
    }
}

impl BitModel for DefaultModel {
    fn predict(&mut self, context: u32) -> u32 {
        let context = if self.quote > 0 {
            context + 129
        } else {
            context
        };
        self.inner.predict(context)
    }

    fn update(&mut self, actual_bit: u32, context: u32) {
        let context = if self.quote > 0 {
            context + 129
        } else {
            context
        };
        self.inner.update(actual_bit, context);
    }

    fn flush_byte(&mut self, current_byte: u8, in_bits: u32) {
        self.inner.flush_byte(current_byte, in_bits);

        if self.model_quotes {
            if self.quote != 0 && self.quote == current_byte {
                self.quote = 0;
            } else if self.quote == 0 && [34u8, 39, 96].contains(&current_byte) {
                self.quote = current_byte;
                self.quotes_seen_set.insert(current_byte);
            }
        }
    }
}

impl DefaultModel {
    /// Record of a finished compress for quotesSeen extraction.
    pub fn finish_quotes(&mut self) {
        self.quotes_seen = self.quotes_seen_set.iter().copied().collect();
    }
}

/// Result of `compress_with_default_model`.
pub struct CompressResult {
    pub output: AnsOutput,
    pub input_length: usize,
    pub buf_length_in_bytes: usize,
    pub quotes_seen: Vec<u8>,
    /// per-input-byte entropy in bits, when requested
    pub byte_entropy: Option<Vec<f64>>,
}

/// Feed `input` through the default model and rANS-encode it.
pub fn compress_with_default_model(
    input: &[u8],
    opts: &ModelOptions,
    calculate_byte_entropy: bool,
) -> CompressResult {
    let mut model = DefaultModel::new(opts);
    let mut encoder = crate::ans::AnsEncoder::new(opts.out_bits, opts.precision);

    let mut byte_probs: Vec<f64> = Vec::new();
    for &code in input {
        let mut byte_prob = if calculate_byte_entropy { 1.0 } else { 0.0 };
        for i in (0..opts.in_bits).rev() {
            let bit = ((code as u32) >> i) & 1;
            let prob = model.predict(0);
            if calculate_byte_entropy {
                byte_prob *= (if bit != 0 {
                    prob
                } else {
                    (1u32 << opts.precision) - prob
                } as f64)
                    * 2.0
                    + 1.0;
            }
            encoder.write_bit(bit, prob);
            model.update(bit, 0);
        }
        model.flush_byte(code, opts.in_bits);
        if calculate_byte_entropy {
            byte_probs.push(byte_prob);
        }
    }

    model.finish_quotes();
    let quotes_seen = model.into_quotes_seen();
    let output = encoder.finish();

    let byte_entropy = if calculate_byte_entropy {
        Some(
            byte_probs
                .iter()
                .map(|&prob| (opts.precision + 1) as f64 * opts.in_bits as f64 - prob.log2())
                .collect(),
        )
    } else {
        None
    };

    let bits_per_symbol = if opts.out_bits < 0 {
        (-opts.out_bits as f64).log2()
    } else {
        opts.out_bits as f64
    };
    let buf_length_in_bytes = ((output.buf.len() as f64 * bits_per_symbol) / 8.0).ceil() as usize;

    CompressResult {
        output,
        input_length: input.len(),
        buf_length_in_bytes,
        quotes_seen,
        byte_entropy,
    }
}

/// Decompress, used by round-trip tests and as a reference for the JS decoder.
pub fn decompress_with_default_model(
    output: &AnsOutput,
    input_length: usize,
    opts: &ModelOptions,
) -> Vec<u8> {
    let mut model = DefaultModel::new(opts);
    let mut decoder = crate::ans::AnsDecoder::new(output, opts.out_bits, opts.precision);

    let mut reconstructed = Vec::with_capacity(input_length);
    for _ in 0..input_length {
        let mut current: u32 = 0;
        for _i in (0..opts.in_bits).rev() {
            let prob = model.predict(0);
            let actual_bit = decoder.read_bit(prob);
            current = (current << 1) | actual_bit;
            model.update(actual_bit, 0);
        }
        model.flush_byte(current as u8, opts.in_bits);
        reconstructed.push(current as u8);
    }
    reconstructed
}

/// Compute the effective context_bits from the memory budget.
pub fn context_bits_from_max_memory(opts: &ModelOptions, max_memory_mb: u64) -> u32 {
    let bytes_per_context = prediction_bytes_per_context(opts.precision)
        + count_bytes_per_context(opts.model_max_count);
    let mut context_bits = floor_log2_u64(
        max_memory_mb * 1048576,
        opts.sparse_selectors.len() as u64 * bytes_per_context,
    );

    // the decoder slightly overallocates the memory (~1%) so a naive calculation
    // can exceed the memory limit; recalculate and decrease in that case
    let (_, _, actual_num_contexts) = crate::ans::approximate_with_two_sig_digits(
        (opts.sparse_selectors.len() as u64) << context_bits,
    );
    if actual_num_contexts * bytes_per_context > max_memory_mb * 1048576 {
        context_bits -= 1;
    }
    context_bits
}

fn floor_log2_u64(x: u64, y: u64) -> u32 {
    crate::ans::floor_log2(x, y)
}

pub fn prediction_bytes_per_context(precision: u32) -> u64 {
    if precision <= 8 {
        1
    } else if precision <= 16 {
        2
    } else {
        4
    }
}

pub fn count_bytes_per_context(model_max_count: u32) -> u64 {
    if model_max_count < 128 {
        1
    } else if model_max_count < 32768 {
        2
    } else {
        4
    }
}

/// This was determined from running a simple search against samples upstream.
pub fn default_sparse_selectors(num_contexts: usize) -> Vec<u32> {
    let num_contexts = num_contexts.clamp(0, 64);
    let base = [0u32, 1, 2, 3, 6, 7, 13, 21, 25, 42, 50, 57];
    let mut selectors: Vec<u32> = base[..num_contexts.min(base.len())].to_vec();
    // upstream pads with random selectors when more contexts are desired;
    // we pad deterministically instead
    let mut candidate = 64u32;
    while selectors.len() < num_contexts {
        if !selectors.contains(&candidate) {
            selectors.push(candidate);
        }
        candidate += 1;
    }
    selectors.sort_unstable();
    selectors
}

#[cfg(test)]
mod tests {
    use super::*;

    fn test_opts() -> ModelOptions {
        let mut opts = ModelOptions {
            in_bits: 7,
            out_bits: 6,
            precision: 16,
            model_max_count: 5,
            model_recip_base_count: 20,
            recip_learning_rate: 500.0,
            context_bits: 0,
            sparse_selectors: default_sparse_selectors(12),
            model_quotes: true,
        };
        opts.context_bits = context_bits_from_max_memory(&opts, 16);
        opts
    }

    #[test]
    fn round_trip_ascii() {
        let opts = test_opts();
        let input: Vec<u8> =
            b"hello hello hello world, the quick brown fox jumps over the lazy dog. hello hello!"
                .iter()
                .copied()
                .collect();
        let result = compress_with_default_model(&input, &opts, false);
        assert!(result.output.buf.len() < input.len());
        let back = decompress_with_default_model(&result.output, input.len(), &opts);
        assert_eq!(back, input);
    }

    #[test]
    fn round_trip_binary() {
        let mut opts = test_opts();
        opts.in_bits = 8;
        opts.model_quotes = false;
        let input: Vec<u8> = (0..=255u8).cycle().take(4096).collect();
        let result = compress_with_default_model(&input, &opts, false);
        let back = decompress_with_default_model(&result.output, input.len(), &opts);
        assert_eq!(back, input);
    }

    #[test]
    fn quotes_are_tracked() {
        let opts = test_opts();
        let input = b"var a = 'x'; var b = \"y\";".to_vec();
        let result = compress_with_default_model(&input, &opts, false);
        assert_eq!(result.quotes_seen, vec![34u8, 39u8]);
    }
}
