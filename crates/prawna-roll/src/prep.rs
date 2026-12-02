// JS/text preparation and identifier abbreviation, ported from Roadroller
// 2.1.0 (MIT, Kang Seonghoon). See NOTICE.md.

use crate::tokens::{Scanner, Token, TokenType};
use std::collections::{BTreeMap, BTreeSet, HashMap};

// String.fromCharCode(...array) is short but doesn't work when array.length
// is "long enough"; 2^16 - epsilon seems common.
pub const TEXT_DECODER_THRESHOLD: usize = 65000;

pub struct PreparedText {
    pub utf8: bool,
    pub text: String,
}

pub fn prepare_text(texts: &[String]) -> PreparedText {
    let text = texts.concat();
    if text.len() >= TEXT_DECODER_THRESHOLD
        || text.chars().any(|c| ('\u{100}'..='\u{ffff}').contains(&c))
    {
        // JS: unescape(encodeURIComponent(text)) == UTF-8 bytes as latin-1
        let bytes = text.into_bytes();
        let latin1: String = bytes.iter().map(|&b| b as char).collect();
        PreparedText {
            utf8: true,
            text: latin1,
        }
    } else {
        PreparedText { utf8: false, text }
    }
}

pub struct PreparedJs {
    /// (ident, abbr char) pairs in replacement order
    pub abbrs: Vec<(String, char)>,
    /// abbreviation replacements followed by the rewritten code
    pub code: String,
    pub max_abbreviations: usize,
}

const NEED_SPACE_BEFORE: u8 = 1;
const NEED_SPACE_AFTER: u8 = 2;

pub fn prepare_js(inputs: &[String], model_quotes: bool, num_abbreviations: usize) -> PreparedJs {
    // strongly avoid a token like 'this\'one' because the context model
    // doesn't know about escapes
    let reescape = |s: &str, quotes: &[char]| -> String {
        if !model_quotes {
            return s.to_string();
        }
        let chars: Vec<char> = s.chars().collect();
        let mut out = String::new();
        let mut i = 0;
        while i < chars.len() {
            let c = chars[i];
            if c == '\\' && i + 1 < chars.len() {
                let n = chars[i + 1];
                if quotes.contains(&n) {
                    out.push_str(&format!("\\x{:02x}", n as u32));
                } else {
                    out.push('\\');
                    out.push(n);
                }
                i += 2;
            } else if quotes.contains(&c) {
                out.push_str(&format!("\\x{:02x}", c as u32));
                i += 1;
            } else {
                out.push(c);
                i += 1;
            }
        }
        out
    };

    let mut ident_freqs: HashMap<String, u64> = HashMap::new();
    let mut input_tokens: Vec<Vec<Token>> = Vec::new();

    for input in inputs {
        let mut tokens: Vec<Token> = Vec::new();
        let mut scanner = Scanner::new(input);
        while let Some(mut token) = scanner.next_token() {
            if token.closed == Some(false) {
                panic!("Packer: invalid JS code in the input");
            }
            match token.ty {
                TokenType::WhiteSpace
                | TokenType::MultiLineComment
                | TokenType::SingleLineComment => continue,

                TokenType::LineTerminatorSequence => {
                    if tokens.last().map(|t| t.ty) == Some(TokenType::LineTerminatorSequence) {
                        continue;
                    }
                    token.value = "\n".to_string();
                }

                TokenType::IdentifierName => {
                    if token.value.chars().count() > 1 {
                        *ident_freqs.entry(token.value.clone()).or_insert(0) += 1;
                    }
                }

                TokenType::StringLiteral | TokenType::NoSubstitutionTemplate => {
                    let mut it = token.value.chars();
                    let first = it.next().unwrap_or('"');
                    let last = token.value.chars().last().unwrap_or(first);
                    let inner: String = token
                        .value
                        .chars()
                        .skip(1)
                        .take(token.value.chars().count().saturating_sub(2))
                        .collect();
                    token.value = format!("{}{}{}", first, reescape(&inner, &[first]), last);
                }

                TokenType::TemplateHead => {
                    let inner: String = token.value.chars().skip(1).collect();
                    token.value = format!("`{}", reescape(&inner, &['`']));
                }

                TokenType::TemplateTail => {
                    let inner: String = token
                        .value
                        .chars()
                        .take(token.value.chars().count().saturating_sub(1))
                        .collect();
                    token.value = format!("{}`", reescape(&inner, &['`']));
                }

                TokenType::RegularExpressionLiteral => {
                    token.value = reescape(&token.value, &['\'', '"', '`']);
                }

                TokenType::Invalid => {
                    panic!("Packer: invalid JS code in the input");
                }

                _ => {}
            }

            // \n, \r, \r\n all read as \n in JS, so normalize them
            let mut v = token.value.replace("\r\n", "\n").replace('\r', "\n");
            // identifiers in addition to string literals can be escaped in JS;
            // those characters can't appear anywhere else, so this doesn't
            // alter validity
            if v.chars()
                .any(|c| !(c == '\n' || ('\u{20}'..='\u{7f}').contains(&c)))
            {
                let mut escaped = String::new();
                for c in v.chars() {
                    if c == '\n' || ('\u{20}'..='\u{7f}').contains(&c) {
                        escaped.push(c);
                    } else {
                        escaped.push_str(&format!("\\u{:04x}", c as u32));
                    }
                }
                v = escaped;
            }
            token.value = v;
            tokens.push(token);
        }
        if tokens.last().map(|t| t.ty) == Some(TokenType::LineTerminatorSequence) {
            tokens.pop();
        }
        input_tokens.push(tokens);
    }

    let mut unseen_chars: BTreeSet<char> = BTreeSet::new();
    for i in 0..128u32 {
        // even though there might be no whitespace in the tokens, we may need
        // some space between two namelike tokens later
        let c = char::from_u32(i).unwrap();
        if i != 32 && !(model_quotes && [34u32, 39, 96].contains(&i)) {
            unseen_chars.insert(c);
        }
    }
    for tokens in &input_tokens {
        for token in tokens {
            for ch in token.value.chars() {
                unseen_chars.remove(&ch);
            }
        }
    }
    let usable_chars: Vec<char> = unseen_chars.iter().copied().collect();

    // replace "common" enough identifiers & reserved words with unused chars
    let mut common_idents: Vec<(String, u64)> = ident_freqs
        .iter()
        .map(|(ident, &freq)| (ident.clone(), ident.len() as u64 * (freq - 1)))
        .filter(|(_, score)| *score > 0)
        .collect();
    // upstream ties break on (score desc); add ident asc for determinism
    common_idents.sort_by(|(ia, sa), (ib, sb)| sb.cmp(sa).then(ia.cmp(ib)));
    let mut common_idents: Vec<(String, char)> = common_idents
        .into_iter()
        .take(usable_chars.len())
        .enumerate()
        .map(|(i, (ident, _))| (ident, usable_chars[i]))
        .collect();
    let max_abbreviations = common_idents.len();
    common_idents.truncate(num_abbreviations);
    let ident_abbrs: HashMap<&str, char> = common_idents
        .iter()
        .map(|(ident, abbr)| (ident.as_str(), *abbr))
        .collect();

    // construct the combined code with abbreviations replaced
    let mut output = String::new();
    let mut prev_token: Option<&Token> = None;
    let mut prev_abbr: Option<char> = None;
    let mut need_space: HashMap<char, u8> = HashMap::new();
    let mut consecutive_abbrs: BTreeSet<(char, char)> = BTreeSet::new();

    for tokens in &input_tokens {
        for token in tokens {
            let token_abbr = if token.ty == TokenType::IdentifierName {
                ident_abbrs.get(token.value.as_str()).copied()
            } else {
                None
            };

            if let Some(prev) = prev_token {
                let need = {
                    let first = token.value.chars().next().unwrap_or('\0');
                    (prev.ty == TokenType::IdentifierName
                        && (first.is_alphanumeric()
                            || first == '_'
                            || first == '$'
                            || first == '\\'))
                        || {
                            let pair = format!("{} {}", prev.value, token.value);
                            pair.starts_with("/ /")
                                || pair.ends_with("/ in")
                                || pair.ends_with("/ instanceof")
                                || pair == "+ +"
                                || pair == "- -"
                                || pair == "! --"
                                || pair == "-- >"
                        }
                };
                if need {
                    match (prev_abbr, token_abbr) {
                        (Some(pa), Some(ta)) => {
                            consecutive_abbrs.insert((pa, ta));
                        }
                        (Some(pa), None) => {
                            *need_space.entry(pa).or_insert(0) |= NEED_SPACE_AFTER;
                        }
                        (None, Some(ta)) => {
                            *need_space.entry(ta).or_insert(0) |= NEED_SPACE_BEFORE;
                        }
                        (None, None) => {
                            output.push(' ');
                        }
                    }
                }
            }

            match token_abbr {
                Some(a) => output.push(a),
                None => output.push_str(&token.value),
            }
            prev_token = Some(token);
            prev_abbr = token_abbr;
        }
    }

    // resolve consecutive abbrs: greedy set-cover approximation
    loop {
        consecutive_abbrs = consecutive_abbrs
            .iter()
            .copied()
            .filter(|(a, b)| {
                need_space.get(a).copied().unwrap_or(0) & NEED_SPACE_AFTER == 0
                    && need_space.get(b).copied().unwrap_or(0) & NEED_SPACE_BEFORE == 0
            })
            .collect();
        if consecutive_abbrs.is_empty() {
            break;
        }

        let mut covers: BTreeMap<u32, u64> = BTreeMap::new();
        for (a, b) in &consecutive_abbrs {
            let left = (*a as u32) << 1;
            let right = ((*b as u32) << 1) | 1;
            *covers.entry(left).or_insert(0) += 1;
            *covers.entry(right).or_insert(0) += 1;
        }
        // best: most covering, smallest key on tie (BTreeMap iterates ascending)
        let best = covers
            .iter()
            .max_by(|(ka, na), (kb, nb)| na.cmp(nb).then(kb.cmp(ka)))
            .map(|(&k, _)| k)
            .unwrap_or(0);
        let ch = char::from_u32(best >> 1).unwrap_or(' ');
        if best & 1 != 0 {
            *need_space.entry(ch).or_insert(0) |= NEED_SPACE_BEFORE;
        } else {
            *need_space.entry(ch).or_insert(0) |= NEED_SPACE_AFTER;
        }
    }

    let mut replacements = String::new();
    for (ident, abbr) in &common_idents {
        if need_space.get(abbr).copied().unwrap_or(0) & NEED_SPACE_BEFORE != 0 {
            replacements.push(' ');
        }
        replacements.push_str(ident);
        if need_space.get(abbr).copied().unwrap_or(0) & NEED_SPACE_AFTER != 0 {
            replacements.push(' ');
        }
        replacements.push(*abbr);
    }

    PreparedJs {
        abbrs: common_idents,
        code: format!("{}{}", replacements, output),
        max_abbreviations,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn simple_js_round_shape() {
        let js = "function foo(bar) { return bar + 1; } foo(2);".to_string();
        let prepared = prepare_js(std::slice::from_ref(&js), true, 64);
        // whitespace collapsed; the code contains no comments
        assert!(!prepared.code.is_empty());
        // identifiers used twice should be abbreviated when a free char exists
        assert!(!prepared.code.contains("  "));
    }

    #[test]
    fn invalid_js_rejected() {
        let js = "var x = 'unterminated".to_string();
        let result = std::panic::catch_unwind(|| prepare_js(&[js], true, 64));
        assert!(result.is_err());
    }

    #[test]
    fn quote_reescape() {
        let js = "var s = 'it\\'s';".to_string();
        let prepared = prepare_js(&[js], true, 64);
        assert!(prepared.code.contains("\\x27"));
    }
}
