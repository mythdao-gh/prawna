// Decoder emission, ported from Roadroller 2.1.0 (MIT, Kang Seonghoon).
// See NOTICE.md. The emitted JavaScript is wire-format version 1:
// upstream-compatible, self-contained decoder + data. Later format versions
// may change the model while keeping the same top-level structure.

use crate::ans::approximate_with_two_sig_digits;
use crate::model::{
    compress_with_default_model, context_bits_from_max_memory, count_bytes_per_context,
    prediction_bytes_per_context, ModelOptions, DYN_MODEL_QUOTES,
};
use crate::prep::{PreparedJs, PreparedText, TEXT_DECODER_THRESHOLD};
use std::collections::{BTreeSet, HashMap};

/// Version of the emitted wire format. v1 == upstream Roadroller 2.1 decoder.
pub const FORMAT_VERSION: u32 = 1;

#[derive(Debug, Clone)]
pub struct PackOptions {
    pub sparse_selectors: Vec<u32>,
    pub max_memory_mb: u64,
    pub precision: u32,
    pub model_max_count: u32,
    pub model_recip_base_count: u32,
    pub recip_learning_rate: f64,
    pub context_bits: Option<u32>,
    pub num_abbreviations: usize,
    pub dynamic_models: u32,
    pub allow_free_vars: bool,
}

impl Default for PackOptions {
    fn default() -> Self {
        PackOptions {
            sparse_selectors: crate::model::default_sparse_selectors(12),
            max_memory_mb: 150,
            precision: 16,
            model_max_count: 5,
            model_recip_base_count: 20,
            recip_learning_rate: 500.0,
            context_bits: None,
            num_abbreviations: 64,
            dynamic_models: DYN_MODEL_QUOTES,
            allow_free_vars: false,
        }
    }
}

#[derive(Debug, Clone)]
pub struct Packed {
    pub first_line: String,
    pub first_line_length_in_bytes: usize,
    pub second_line: String,
    pub free_vars: Vec<char>,
    pub max_abbreviations: usize,
}

impl Packed {
    /// Combined output as written by the upstream CLI.
    pub fn to_output(&self) -> String {
        format!("{}{}", self.first_line, self.second_line)
    }

    /// Estimated final size after DEFLATE/gzip, matching upstream's estimate.
    pub fn estimate_length(&self) -> usize {
        // the first line is mostly 6-bit code; see upstream comment for the
        // derivation of the 1 + 1/384 factor and the +35 bytes
        let incompressible_first_line_length = self
            .first_line
            .chars()
            .filter(|&c| !(c == '\u{1c}' || ('\u{3f}'..='\u{7e}').contains(&c)))
            .count();
        let second_line_estimate = if self.second_line.len() <= 2583 {
            crate::deflate::estimate_deflated_size(&self.second_line)
        } else {
            // the upstream estimator caps at 2583 chars; score larger decoders
            // by summing windows (only used for relative comparison)
            let chars: Vec<char> = self.second_line.chars().collect();
            chars
                .chunks(2583)
                .map(|w| {
                    let s: String = w.iter().collect();
                    crate::deflate::estimate_deflated_size(&s)
                })
                .sum()
        };
        35 + incompressible_first_line_length
            + ((self.first_line_length_in_bytes as f64 * (1.0 + 1.0 / 384.0)).ceil() as usize)
            + second_line_estimate
    }
}

pub fn do_pack(
    prepared_text: &PreparedText,
    prepared_js: &PreparedJs,
    main_input_action: &str,
    options: &PackOptions,
) -> Packed {
    // combined input: latin-1 bytes of text then code
    let mut combined_input: Vec<u8> = Vec::new();
    for c in prepared_text.text.chars() {
        combined_input.push(c as u32 as u8);
    }
    for c in prepared_js.code.chars() {
        combined_input.push(c as u32 as u8);
    }

    let in_bits = if combined_input.iter().all(|&c| c <= 0x7f) {
        7
    } else {
        8
    };
    let out_bits: i32 = 6;
    let model_quotes = options.dynamic_models & DYN_MODEL_QUOTES != 0;

    let mut model_opts = ModelOptions {
        in_bits,
        out_bits,
        precision: options.precision,
        model_max_count: options.model_max_count,
        model_recip_base_count: options.model_recip_base_count,
        recip_learning_rate: options.recip_learning_rate,
        context_bits: 0,
        sparse_selectors: options.sparse_selectors.clone(),
        model_quotes,
    };
    let context_bits = options
        .context_bits
        .unwrap_or_else(|| context_bits_from_max_memory(&model_opts, options.max_memory_mb));
    model_opts.context_bits = context_bits;

    let result = compress_with_default_model(&combined_input, &model_opts, false);
    let buf = &result.output.buf;
    let state = result.output.state;
    let input_length = combined_input.len();
    let buf_length_in_bytes = result.buf_length_in_bytes;
    let quotes_seen = &result.quotes_seen;

    let num_models = options.sparse_selectors.len();
    let prediction_bits = 8 * prediction_bytes_per_context(options.precision);
    let count_bits = 8 * count_bytes_per_context(options.model_max_count);

    let mut selectors: Vec<Vec<u32>> = Vec::new();
    for &selector in &options.sparse_selectors {
        let mut bits = Vec::new();
        let mut j = 0;
        while (1u32 << j) <= selector {
            if (selector >> j) & 1 != 0 {
                bits.push(j + 1);
            }
            j += 1;
        }
        bits.reverse();
        selectors.push(bits);
    }
    let single_digit_selectors = options.sparse_selectors.iter().all(|&sel| sel < 512);
    let quotes: &[u8] = quotes_seen;

    // 2+ decimal digits doesn't seem to make any difference after DEFLATE
    let model_base_count = match options.model_recip_base_count {
        1 => "1".to_string(),
        2 => ".5".to_string(),
        5 => ".2".to_string(),
        10 => ".1".to_string(),
        n => format!("1/{}", n),
    };

    // JS allows \0 but <script> replaces it with U+FFFE, so we are fine to
    // use it with eval but not outside
    let escape_char_in_template = |c: char| -> String {
        match c {
            '\0' => "\\0".to_string(),
            '\r' => {
                if options.allow_free_vars {
                    "\\r".to_string()
                } else {
                    "\\\\r".to_string()
                }
            }
            '\\' => {
                if options.allow_free_vars {
                    "\\\\".to_string()
                } else {
                    "\\\\\\\\".to_string()
                }
            }
            '`' => {
                if options.allow_free_vars {
                    "\\`".to_string()
                } else {
                    "\\\\`".to_string()
                }
            }
            _ => c.to_string(),
        }
    };
    let escape_char_in_char_class = |c: char| -> String {
        match c {
            '\0' => "\\0".to_string(),
            '"' => {
                if options.allow_free_vars {
                    "\"".to_string()
                } else {
                    "\\\"".to_string()
                }
            }
            '\r' => {
                if options.allow_free_vars {
                    "\\r".to_string()
                } else {
                    "\\\\r".to_string()
                }
            }
            '\n' => {
                if options.allow_free_vars {
                    "\\n".to_string()
                } else {
                    "\\\\n".to_string()
                }
            }
            '\\' => {
                if options.allow_free_vars {
                    "\\\\".to_string()
                } else {
                    "\\\\\\\\".to_string()
                }
            }
            ']' => {
                if options.allow_free_vars {
                    "\\]".to_string()
                } else {
                    "\\\\]".to_string()
                }
            }
            _ => c.to_string(),
        }
    };

    let make_char_class = |set: &BTreeSet<u32>, toggle: bool| -> String {
        let mut ranges: Vec<String> = Vec::new();
        let mut run_start: i64 = -1;
        for i in 0..=(1u32 << in_bits) {
            if i < (1u32 << in_bits) && set.contains(&i) == toggle {
                if run_start < 0 {
                    run_start = i as i64;
                }
            } else if run_start >= 0 {
                let run_end = i as i64 - 1;
                let mut range =
                    escape_char_in_char_class(char::from_u32(run_start as u32).unwrap_or('\0'));
                if run_start + 1 < run_end {
                    range.push('-');
                }
                if run_start < run_end {
                    range.push_str(&escape_char_in_char_class(
                        char::from_u32(run_end as u32).unwrap_or('\0'),
                    ));
                }
                ranges.push(range);
                run_start = -1;
            }
        }
        // make sure that the first range doesn't start with ^
        // (upstream 2.1.0 has `ranges.push(ranges.unshift())` here, a no-op +
        // stray length element; we do the intended shift-to-end instead)
        if !ranges.is_empty() && ranges[0].starts_with('^') {
            if ranges.len() > 1 {
                let first = ranges.remove(0);
                ranges.push(first);
            } else {
                ranges[0] = format!("\\{}", ranges[0]);
            }
        }
        format!("{}{}", if toggle { "" } else { "^" }, ranges.join(""))
    };

    let stringified_input = |utf8: bool| -> String {
        if utf8 || input_length >= TEXT_DECODER_THRESHOLD {
            "new TextDecoder().decode(new Uint8Array(ο))".to_string()
        } else {
            "String.fromCharCode(...ο)".to_string()
        }
    };

    let pow2 = |n: i32| -> String {
        if n < 10 || n > options.precision as i32 + 10 {
            return format!("{}", 1u64 << n);
        }
        let n = n - options.precision as i32 - 1;
        if n < 0 {
            format!("θ/{}", 1u64 << (-n))
        } else if n > 0 {
            format!("θ*{}", 1u64 << n)
        } else {
            "θ".to_string()
        }
    };

    // only keep two significant digits, rounding up
    let (context_mant, context_exp, _) =
        approximate_with_two_sig_digits((num_models as u64) << context_bits);
    let context_size = format!("{}e{}", context_mant, context_exp);

    // 0. first line: compressed data, lowest 6 bits used, higher bits chosen
    // to avoid escape sequences; the first few symbols are the initial state
    let six_bit = |c: u64| -> char {
        let c = if c == 0x1c || c == 0x3f { c } else { c | 0x40 };
        char::from_u32(c as u32).unwrap_or('?')
    };
    let mut state_bytes: Vec<u64> = Vec::new();
    let mut st = state;
    while st > 0 {
        state_bytes.push(st & ((1u64 << out_bits) - 1));
        st >>= out_bits;
    }
    state_bytes.reverse();
    let mut first_line = String::from("ι='");
    for &s in &state_bytes {
        first_line.push(six_bit(s));
    }
    for &b in buf {
        first_line.push(six_bit(b));
    }
    first_line.push('\'');

    // 1. variable initializations (position depends on options)
    let mut second_line_init: Vec<(char, String)> = vec![
        ('θ', format!("1<<{}", options.precision + 1)),
        (
            'ω',
            format!(
                "[{}]",
                (0..num_models).map(|_| "0").collect::<Vec<_>>().join(",")
            ),
        ),
        (
            'π',
            format!(
                "new Uint{}Array({}).fill(1<<{})",
                prediction_bits,
                context_size,
                options.precision - 1
            ),
        ),
        (
            'κ',
            format!("new Uint{}Array({})", count_bits, context_size),
        ),
    ];
    if !options.allow_free_vars {
        second_line_init.insert(0, ('ο', "[]".to_string()));
        second_line_init.push(('τ', "0".to_string()));
        second_line_init.push(('ρ', "0".to_string()));
        second_line_init.push(('λ', "0".to_string()));
        if !quotes.is_empty() {
            second_line_init.push(('χ', "0".to_string()));
        }
    }

    let mut second_line = String::new();

    // 2. read loop over the known input length
    if options.allow_free_vars {
        second_line.push_str("for(ο=[τ=ρ=λ=");
        if !quotes.is_empty() {
            second_line.push_str("χ=");
        }
        second_line.push_str("0];");
    } else {
        second_line.push_str("for(;");
    }
    second_line.push_str(&format!("λ<{};", input_length));

    // 9. per-byte postprocessing
    if !quotes.is_empty() {
        second_line.push_str(&format!("ο[λ++]=ν-={}", 1u32 << in_bits));
        second_line.push_str(",χ=χ?ν-χ&&χ:");
        if quotes.len() > 1 {
            let conds: Vec<String> = quotes.iter().map(|q| format!("ν=={}", q)).collect();
            second_line.push_str(&format!("({})&&ν", conds.join("|")));
        } else {
            second_line.push_str(&format!("ν=={}&&ν", quotes[0]));
        }
    } else {
        second_line.push_str(&format!("ο[λ++]=ν-{}", 1u32 << in_bits));
    }
    second_line.push(')');

    // 3. bitwise read loop
    second_line.push_str(&format!("for(ν=1;ν<{};", 1u32 << in_bits));

    // 6. mixed prediction Σ
    second_line.push_str("ε=φ.map((δ,μ)=>(α=π[δ]*2+1,α=Math.log(α/(θ-α)),Σ-=ω[μ]*α,");
    second_line.push_str(&format!("α/{}", options.recip_learning_rate));
    second_line.push_str(")),");

    // 7. read a single bit
    second_line.push_str("Σ=~-θ/(1+Math.exp(Σ))|1,");
    second_line.push_str("β=τ%θ<Σ,");
    second_line.push_str(&format!(
        "τ=τ%θ+(β?Σ:θ-Σ)*(τ>>{})-!β*Σ,",
        options.precision + 1
    ));

    // 8. update contexts and weights
    second_line.push_str("φ.map((δ,μ)=>(α=π[δ]+=(");
    second_line.push_str(&format!(
        "β*{}-π[δ]<<{})/((κ[δ]+=κ[δ]<{})+{})>>{},",
        pow2(options.precision as i32),
        29 - options.precision,
        options.model_max_count,
        model_base_count,
        29 - options.precision
    ));
    second_line.push_str("ω[μ]+=ε[μ]*(β-Σ/θ))),");
    second_line.push_str("ν=ν*2+β)");

    // 4. context hashes
    second_line.push_str("for(");
    if single_digit_selectors {
        let joined: Vec<String> = selectors
            .iter()
            .map(|bits| bits.iter().map(u32::to_string).collect::<String>())
            .collect();
        second_line.push_str(&format!("φ='{}'.split(Σ=0)", joined.join("0")));
    } else {
        let json: Vec<String> = selectors
            .iter()
            .map(|bits| {
                format!(
                    "[{}]",
                    bits.iter()
                        .map(u32::to_string)
                        .collect::<Vec<_>>()
                        .join(",")
                )
            })
            .collect();
        second_line.push_str(&format!("Σ=0,φ=[{}]", json.join(",")));
    }
    second_line.push_str(".map((δ,μ)=>(α=0,");
    if single_digit_selectors {
        second_line.push_str("[...δ]");
    } else {
        second_line.push('δ');
    }
    second_line.push_str(".map((δ,μ)=>(α=α*997+(ο[λ-δ]|0)|0)),");
    second_line.push_str(&format!("{}-1&α*997+ν", pow2(context_bits as i32)));
    if !quotes.is_empty() {
        second_line.push_str("+!!χ*129");
    }
    second_line.push_str(&format!(")*{}+μ)", num_models));

    // 5. renormalize
    second_line.push_str(&format!(";τ<{}", pow2(28 - out_bits)));
    second_line.push_str(&format!(
        ";τ=τ*{}|ι.charCodeAt(ρ++)&{});",
        1u64 << out_bits,
        (1u64 << out_bits) - 1
    ));

    // 10. postprocessing and action
    let mut output_var = String::from("κ");
    if prepared_js.code.is_empty() {
        output_var = stringified_input(prepared_text.utf8);
    } else if prepared_js.abbrs.is_empty() {
        if options.allow_free_vars {
            output_var = format!("κ=π={}", stringified_input(false));
        } else {
            output_var = stringified_input(false);
        }
    } else if prepared_js.abbrs.len() < 3 {
        second_line.push_str(&format!(
            "κ={}{};",
            if options.allow_free_vars { "π=" } else { "" },
            stringified_input(false)
        ));
        for (_, abbr) in &prepared_js.abbrs {
            second_line.push_str(&format!(
                "with(κ.split(`{}`))κ=join(shift());",
                escape_char_in_template(*abbr)
            ));
        }
    } else {
        let abbr_char_set: BTreeSet<u32> =
            prepared_js.abbrs.iter().map(|(_, a)| *a as u32).collect();
        let class1 = make_char_class(&abbr_char_set, true);
        let class2 = make_char_class(&abbr_char_set, false);
        let abbr_char_class = if class2.chars().count() < class1.chars().count() {
            class2
        } else {
            class1
        };
        second_line.push_str(&format!(
            "for(κ={};π=/[{}]/.exec(κ);)with(κ.split(π))κ=join(shift());",
            stringified_input(false),
            abbr_char_class
        ));
    }

    let (scope_sensitive, prefix, suffix) = match main_input_action {
        "eval" => (true, "eval(", ")"),
        "write" => (false, "document.write(", ")"),
        "console" => (false, "console.log(", ")"),
        "return" => (true, "", ""),
        _ => panic!("Packer: unknown input action"),
    };

    // every variable is named in greek and only replaced at the end
    let mut placeholder_names: Vec<char> = vec!['ι'];
    for (v, _) in &second_line_init {
        placeholder_names.push(*v);
    }
    for v in "Σαβδεθκλμνοπρτφχω".chars() {
        if !second_line_init.iter().any(|(w, _)| *w == v) {
            placeholder_names.push(v);
        }
    }
    let mut actual_names: Vec<char> = vec!['M']; // from `Math`
    actual_names.extend("charCodeAt".chars());
    actual_names.extend("Uiny".chars()); // from Uint##Array
    actual_names.extend("xp".chars()); // from exp
    if !quotes.is_empty() {
        actual_names.push('f'); // from `for`
    }

    let mut free_vars: Vec<char> = Vec::new();
    if options.allow_free_vars {
        first_line.push(';');
        let mut init_str = String::new();
        for (v, e) in &second_line_init {
            init_str.push_str(&format!("{}={};", v, e));
        }
        second_line = format!(
            "{}{}{}{}{}",
            init_str, second_line, prefix, output_var, suffix
        );
    } else {
        first_line = format!("Function(\"[{}\"", first_line);
        let actual_rest: String = actual_names[1..].iter().collect();
        second_line = format!(",...']{}',\"{}", actual_rest, second_line);
        let args = format!(
            "[],{}",
            second_line_init
                .iter()
                .map(|(_, e)| e.clone())
                .collect::<Vec<_>>()
                .join(",")
        );
        if scope_sensitive {
            first_line = format!("{}{}", prefix, first_line);
            let need_space = output_var
                .chars()
                .next()
                .map(|c| {
                    c.is_ascii_alphanumeric()
                        || c == '_'
                        || c == '$'
                        || ('\u{0380}'..='\u{03ff}').contains(&c)
                })
                .unwrap_or(false);
            second_line.push_str(&format!(
                "return{}{}\")({}){}",
                if need_space { " " } else { "" },
                output_var,
                args,
                suffix
            ));
        } else {
            second_line.push_str(&format!("{}{}{}\")({})", prefix, output_var, suffix, args));
        }
    }

    // remap greek letters to the actual names
    let id_map: HashMap<char, char> = placeholder_names
        .iter()
        .copied()
        .zip(actual_names.iter().copied())
        .collect();
    let remap = |s: &str| -> String {
        s.chars()
            .map(|c| {
                if (c as u32) > 0x7f {
                    *id_map.get(&c).unwrap_or(&c)
                } else {
                    c
                }
            })
            .collect()
    };
    first_line = remap(&first_line);
    second_line = remap(&second_line);

    let bound_vars = ['δ', 'μ']; // always local to .map()
    if options.allow_free_vars {
        let mut fv: Vec<char> = id_map
            .iter()
            .filter(|(k, _)| !bound_vars.contains(k))
            .map(|(_, &v)| v)
            .collect();
        fv.sort_unstable();
        free_vars = fv;
    }

    Packed {
        first_line,
        first_line_length_in_bytes: buf_length_in_bytes,
        second_line,
        free_vars,
        max_abbreviations: prepared_js.max_abbreviations,
    }
}
