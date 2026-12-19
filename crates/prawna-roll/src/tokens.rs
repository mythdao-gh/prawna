// JS tokenizer, ported from Roadroller 2.1.0's vendored js-tokens
// (MIT, Simon Lydell / Kang Seonghoon). See NOTICE.md.
//
// js-tokens is regex-driven with Unicode property classes that Rust's regex
// crate lacks, so this is a hand-rolled scanner matching the same token
// boundaries, including the regex-vs-division disambiguation state machine.

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TokenType {
    StringLiteral,
    NoSubstitutionTemplate,
    TemplateHead,
    TemplateMiddle,
    TemplateTail,
    RegularExpressionLiteral,
    MultiLineComment,
    SingleLineComment,
    IdentifierName,
    NumericLiteral,
    Punctuator,
    WhiteSpace,
    LineTerminatorSequence,
    PrivateIdentifier,
    Invalid,
}

#[derive(Debug, Clone)]
pub struct Token {
    pub ty: TokenType,
    pub value: String,
    pub closed: Option<bool>,
}

const TAG_JS: u8 = 1;
const TAG_JS_NON_EXPRESSION_PAREN: u8 = 2;
const TAG_INTERPOLATION_IN_TEMPLATE: u8 = 3;

// pseudo-tokens from the upstream regexes
const TOK_EXPRESSION_BRACE_END: &str = "?A";
const TOK_POSTFIX_INC_DEC: &str = "?B";
const TOK_UNARY_INC_DEC: &str = "?C";
const TOK_INTERPOLATION_IN_TEMPLATE: &str = "?D";
const TOK_NO_LINE_TERMINATOR_HERE: &str = "?E";
const TOK_NON_EXPRESSION_PAREN_END: &str = "?F";
const TOK_NON_EXPRESSION_PAREN_KEYWORD: &str = "?G";

struct Mode {
    tag: u8,
    nesting: usize,
}

pub struct Scanner<'a> {
    // UTF-16 code units, matching JS string semantics exactly
    units: Vec<u16>,
    pos: usize,
    last_significant_token: String,
    stack: Vec<Mode>,
    braces: Vec<bool>,
    paren_nesting: usize,
    postfix_inc_dec: bool,
    _marker: std::marker::PhantomData<&'a str>,
}

fn is_id_start_cp(cp: u32) -> bool {
    matches!(cp, 0x24 | 0x5F) || // $ _
        (0x41..=0x5A).contains(&cp) ||
        (0x61..=0x7A).contains(&cp) ||
        (0x200C..=0x200D).contains(&cp) ||
        (cp >= 0x80 && unicode_ident::is_xid_start(char::from_u32(cp).unwrap_or('\0')))
}

fn is_id_continue_cp(cp: u32) -> bool {
    is_id_start_cp(cp)
        || (0x30..=0x39).contains(&cp) // 0-9
        || (cp >= 0x80 && unicode_ident::is_xid_continue(char::from_u32(cp).unwrap_or('\0')))
}

impl<'a> Scanner<'a> {
    pub fn new(input: &'a str) -> Self {
        Scanner {
            units: input.encode_utf16().collect(),
            pos: 0,
            last_significant_token: String::new(),
            stack: vec![Mode {
                tag: TAG_JS,
                nesting: 0,
            }],
            braces: Vec::new(),
            paren_nesting: 0,
            postfix_inc_dec: false,
            _marker: std::marker::PhantomData,
        }
    }

    fn len(&self) -> usize {
        self.units.len()
    }

    fn ch(&self, i: usize) -> u16 {
        if i < self.units.len() {
            self.units[i]
        } else {
            0xFFFF // sentinel, never a valid match
        }
    }

    /// Decode the code point at `i`: (code point, number of UTF-16 units).
    fn cp(&self, i: usize) -> (u32, usize) {
        let u = self.ch(i);
        if (0xD800..0xDC00).contains(&u) {
            let v = self.ch(i + 1);
            if (0xDC00..0xE000).contains(&v) {
                return (
                    0x10000 + (((u as u32) - 0xD800) << 10) + (v as u32 - 0xDC00),
                    2,
                );
            }
        }
        (u as u32, 1)
    }

    fn slice(&self, start: usize, end: usize) -> String {
        String::from_utf16_lossy(&self.units[start..end])
    }

    fn mode_tag(&self) -> u8 {
        self.stack.last().map(|m| m.tag).unwrap_or(TAG_JS)
    }

    fn mode_nesting(&self) -> usize {
        self.stack.last().map(|m| m.nesting).unwrap_or(0)
    }

    // TokensPrecedingExpression:
    // /^(?:[\/+-]|\.{3}|\?[C-F])?$|[{}([,;<>=*%&|^!~?:]$/
    fn tokens_preceding_expression(&self) -> bool {
        let t = &self.last_significant_token;
        if t.is_empty()
            || t == "/"
            || t == "+"
            || t == "-"
            || t == "..."
            || t == TOK_UNARY_INC_DEC
            || t == TOK_INTERPOLATION_IN_TEMPLATE
            || t == TOK_NO_LINE_TERMINATOR_HERE
            || t == TOK_NON_EXPRESSION_PAREN_END
        {
            return true;
        }
        let last = t.chars().last().unwrap_or('\0');
        matches!(
            last,
            '{' | '}'
                | '('
                | '['
                | ','
                | ';'
                | '<'
                | '>'
                | '='
                | '*'
                | '%'
                | '&'
                | '|'
                | '^'
                | '!'
                | '~'
                | '?'
                | ':'
        )
    }

    // TokensNotPrecedingObjectLiteral: /^(?:=>|[;\]){}]|else|\?[EF])?$/
    fn tokens_not_preceding_object_literal(&self) -> bool {
        let t = &self.last_significant_token;
        if t.is_empty()
            || t == "=>"
            || t == TOK_NO_LINE_TERMINATOR_HERE
            || t == TOK_NON_EXPRESSION_PAREN_END
        {
            return true;
        }
        if t == "else" {
            return true;
        }
        let last = t.chars().last().unwrap_or('\0');
        matches!(last, ';' | ']' | ')' | '{' | '}')
    }

    // KeywordsWithExpressionAfter
    fn keyword_with_expression_after(t: &str) -> bool {
        matches!(
            t,
            "await"
                | "case"
                | "default"
                | "delete"
                | "do"
                | "else"
                | "instanceof"
                | "new"
                | "return"
                | "throw"
                | "typeof"
                | "void"
                | "yield"
        )
    }

    fn keyword_with_no_line_terminator_after(t: &str) -> bool {
        matches!(t, "return" | "throw" | "yield")
    }

    /// RegularExpressionLiteral:
    /// /\/(?![*\/])(?:\[(?:(?![\]\\]).|\\.)*\]|(?![\/\]\\]).|\\.)*(\/[$_…]*|\\)?/
    fn scan_regex(&self, start: usize) -> Option<(usize, bool)> {
        if self.ch(start) != b'/' as u16 {
            return None;
        }
        let mut i = start + 1;
        let c = self.ch(i);
        if c == b'*' as u16 || c == b'/' as u16 {
            return None;
        }
        loop {
            if i >= self.len() {
                return None;
            }
            let c = self.ch(i);
            match c as u32 {
                0x5B => {
                    // '[' character class
                    i += 1;
                    loop {
                        if i >= self.len() {
                            return None;
                        }
                        let c = self.ch(i);
                        if c == b'\\' as u16 {
                            i += 2;
                        } else if c == b']' as u16 {
                            i += 1;
                            break;
                        } else {
                            i += 1;
                        }
                    }
                }
                0x5C => {
                    // '\\' escape
                    i += 2;
                }
                c32 if c32 == b'/' as u32 => {
                    // closing slash: consume flags
                    i += 1;
                    while i < self.len() {
                        let (cp, w) = self.cp(i);
                        if cp == 0x24
                            || cp == 0x5F
                            || (0x200C..=0x200D).contains(&cp)
                            || is_id_continue_cp(cp)
                        {
                            i += w;
                        } else {
                            break;
                        }
                    }
                    return Some((i, true));
                }
                c32 if c32 == 0x0A || c32 == 0x0D => {
                    // JS regex: `.` doesn't match line terminators, so the
                    // token can't span them
                    return None;
                }
                c32 if c32 == b']' as u32 => {
                    // (?![\/\]\\]) blocks a bare ']' outside a class
                    return None;
                }
                _ => {
                    let (_, w) = self.cp(i);
                    i += w;
                }
            }
        }
    }

    /// Punctuator: longest-match ordered alternation.
    fn scan_punctuator(&self, start: usize) -> Option<(usize, &'static str)> {
        let u = |k: usize| self.ch(start + k) as u32;
        let c0 = u(0);
        let c1 = u(1);
        let c2 = u(2);

        // -- | ++
        if (c0 == b'-' as u32 && c1 == b'-' as u32) || (c0 == b'+' as u32 && c1 == b'+' as u32) {
            return Some((start + 2, if c0 == b'-' as u32 { "--" } else { "++" }));
        }
        // =>
        if c0 == b'=' as u32 && c1 == b'>' as u32 {
            return Some((start + 2, "=>"));
        }
        // ...
        if c0 == b'.' as u32 && c1 == b'.' as u32 && c2 == b'.' as u32 {
            return Some((start + 3, "..."));
        }
        // \??\.(?!\d)
        if c0 == b'.' as u32 {
            return Some((start + 1, "."));
        }
        if c0 == b'?' as u32 && c1 == b'.' as u32 && !((u(2)) >= b'0' as u32 && u(2) <= b'9' as u32)
        {
            return Some((start + 2, "?."));
        }
        // compound groups, longest first. Slice by UTF-16 code units then
        // compare on those units (a code-unit cut can land inside a
        // multi-byte char — found at scale on Safe's `–` in a comment), so
        // the string slices below are unit-based, not byte-based.
        let take = |n: usize| -> String {
            let end = (start + n).min(self.len());
            self.slice(start, end)
        };
        let s4 = take(4);
        let s3: String = s4.chars().take(3).collect();
        let s2: String = s4.chars().take(2).collect();
        // 4-char: >>>=
        if s4 == ">>>=" {
            return Some((start + 4, ">>>="));
        }
        // 3-char: **= &&= ||= ??= <<= >>= >>> === !==
        let three = [
            "**=", "&&=", "||=", "??=", "<<=", ">>=", ">>>", "===", "!==",
        ];
        for t in three {
            if s3 == t {
                return Some((start + 3, t));
            }
        }
        // 2-char: && || ?? += -= %= &= |= ^= *= ** << >> <= >= != ==
        let two = [
            "&&", "||", "??", "+=", "-=", "%=", "&=", "|=", "^=", "*=", "**", "<<", ">>", "<=",
            ">=", "!=", "==",
        ];
        for t in two {
            if s2 == t {
                return Some((start + 2, t));
            }
        }
        // /= — but not // or /* (comments), handled by callers before this
        if s2 == "/=" {
            return Some((start + 2, "/="));
        }
        // single-char: [+-\-%&|^<>!=/~?,:;[\](){}] and `.` handled above
        const SINGLES: &[char] = &[
            '+', '-', '*', '%', '&', '|', '^', '<', '>', '!', '=', '/', '~', '?', ',', ':', ';',
            '[', ']', '(', ')', '{', '}',
        ];
        let c0c = char::from_u32(c0).unwrap_or('\0');
        if let Some(pos) = SINGLES.iter().position(|&s| s == c0c) {
            const NAMES: &[&str] = &[
                "+", "-", "*", "%", "&", "|", "^", "<", ">", "!", "=", "/", "~", "?", ",", ":",
                ";", "[", "]", "(", ")", "{", "}",
            ];
            return Some((start + 1, NAMES[pos]));
        }
        None
    }

    /// IdentifierName:
    /// /(?=[$_\p{ID_Start}\\])(?:[$_…\p{ID_Continue}]|\\u[0-9a-fA-F]{4}|\\u\{[0-9a-fA-F]+\})+/
    fn scan_identifier(&self, start: usize) -> Option<usize> {
        let mut i = start;
        let mut consumed_any = false;
        while i < self.len() {
            let c = self.ch(i);
            if c == b'\\' as u16 {
                // \uXXXX or \u{XXXX}
                if self.ch(i + 1) == b'u' as u16 {
                    if self.ch(i + 2) == b'{' as u16 {
                        let mut j = i + 3;
                        let start_digits = j;
                        while j < self.len() {
                            let c = self.ch(j) as u32;
                            if (c >= b'0' as u32 && c <= b'9' as u32)
                                || (c >= b'a' as u32 && c <= b'f' as u32)
                                || (c >= b'A' as u32 && c <= b'F' as u32)
                            {
                                j += 1;
                            } else {
                                break;
                            }
                        }
                        if j > start_digits && self.ch(j) == b'}' as u16 {
                            i = j + 1;
                            consumed_any = true;
                            continue;
                        }
                        return None;
                    } else {
                        let mut ok = true;
                        for k in 0..4 {
                            let c = self.ch(i + 2 + k) as u32;
                            let hex = (c >= b'0' as u32 && c <= b'9' as u32)
                                || (c >= b'a' as u32 && c <= b'f' as u32)
                                || (c >= b'A' as u32 && c <= b'F' as u32);
                            if !hex {
                                ok = false;
                                break;
                            }
                        }
                        if ok {
                            i += 6;
                            consumed_any = true;
                            continue;
                        }
                        return None;
                    }
                }
                return None;
            }
            let (cp, w) = self.cp(i);
            let ok = if !consumed_any {
                is_id_start_cp(cp)
            } else {
                is_id_continue_cp(cp)
            };
            if !ok {
                break;
            }
            i += w;
            consumed_any = true;
        }
        if consumed_any { Some(i) } else { None }
    }

    /// StringLiteral: /(['"])(?:(?!\1)[^\\\n\r]|\\(?:\r\n|[^]))*(\1)?/
    fn scan_string(&self, start: usize) -> Option<(usize, bool)> {
        let q = self.ch(start);
        if q != b'\'' as u16 && q != b'"' as u16 {
            return None;
        }
        let mut i = start + 1;
        while i < self.len() {
            let c = self.ch(i);
            if c == q {
                return Some((i + 1, true));
            }
            if c == b'\\' as u16 {
                // \r\n counts as one escape; \ followed by anything else
                let n = self.ch(i + 1);
                if n == b'\r' as u16 && self.ch(i + 2) == b'\n' as u16 {
                    i += 3;
                } else {
                    let (_, w) = self.cp(i + 1);
                    i += 1 + w;
                }
                continue;
            }
            if c == b'\n' as u16 || c == b'\r' as u16 {
                // unterminated
                return Some((i, false));
            }
            i += 1;
        }
        Some((i, false))
    }

    /// NumericLiteral (see upstream regex).
    fn scan_numeric(&self, start: usize) -> Option<usize> {
        let u = |k: usize| self.ch(start + k) as u32;
        let c0 = u(0);
        let is_digit = |c: u32| (b'0' as u32..=b'9' as u32).contains(&c);
        let is_hex = |c: u32| {
            (b'0' as u32..=b'9' as u32).contains(&c)
                || (b'a' as u32..=b'f' as u32).contains(&c)
                || (b'A' as u32..=b'F' as u32).contains(&c)
        };
        // 0x/0o/0b prefixed; radix is 16, 8, or 2
        if c0 == b'0' as u32 {
            let c1 = u(1);
            let radix: u8 = match c1 as u8 as char {
                'x' | 'X' => 16,
                'o' | 'O' => 8,
                'b' | 'B' => 2,
                _ => 0,
            };
            if radix != 0 {
                let radix_ok = |c: u32| match radix {
                    16 => is_hex(c),
                    8 => (b'0' as u32..=b'7' as u32).contains(&c),
                    _ => c == b'0' as u32 || c == b'1' as u32,
                };
                // first digit mandatory, no leading underscore
                let mut j = start + 2;
                if !radix_ok(u(j - start)) {
                    return None;
                }
                j += 1;
                loop {
                    let c = u(j - start);
                    if radix_ok(c) {
                        j += 1;
                    } else if c == b'_' as u32 && radix_ok(u(j - start + 1)) {
                        j += 2;
                    } else {
                        break;
                    }
                }
                if u(j - start) == b'n' as u32 {
                    j += 1;
                }
                return Some(j);
            }
        }

        // 0n
        if c0 == b'0' as u32 && u(1) == b'n' as u32 {
            return Some(start + 2);
        }

        // decimal part: (0(?!\d)|0\d*[89]\d*|[1-9](?:_?\d)*)(?:\.(?:\d(?:_?\d)*)?)? | \.\d…
        let mut j = start;
        let mut saw_int_digits = false;
        if is_digit(c0) {
            // integer part with separators (lenient: upstream alternation)
            while is_digit(u(j - start))
                || (u(j - start) == b'_' as u32 && is_digit(u(j - start + 1)))
            {
                j += 1;
                saw_int_digits = true;
            }
        }
        let mut saw_frac = false;
        if u(j - start) == b'.' as u32 {
            let mut k = j + 1;
            let mut frac_digits = false;
            while is_digit(u(k - start))
                || (u(k - start) == b'_' as u32 && is_digit(u(k - start + 1)))
            {
                k += 1;
                frac_digits = true;
            }
            if saw_int_digits || frac_digits {
                j = k;
                saw_frac = true;
            }
        }
        // leading-dot form: .digits
        if !saw_int_digits && !saw_frac {
            if u(0) == b'.' as u32 && is_digit(u(1)) {
                let mut k = start + 1;
                while is_digit(u(k - start))
                    || (u(k - start) == b'_' as u32 && is_digit(u(k - start + 1)))
                {
                    k += 1;
                }
                j = k;
            } else if is_digit(c0) {
                j = start + 1; // at least the first digit
            } else {
                return None;
            }
        }
        // numeric separator regexes only allow a digit after `_`; the
        // loops above handle that, so nothing further to do here
        let _ = saw_frac;
        // bigint suffix
        if u(j - start) == b'n' as u32 {
            return Some(j + 1);
        }
        // exponent
        let e = u(j - start);
        if e == b'e' as u32 || e == b'E' as u32 {
            let mut k = j + 1;
            let s = u(k - start);
            if s == b'+' as u32 || s == b'-' as u32 {
                k += 1;
            }
            if is_digit(u(k - start)) {
                while is_digit(u(k - start))
                    || (u(k - start) == b'_' as u32 && is_digit(u(k - start + 1)))
                {
                    k += 1;
                }
                j = k;
            }
        }
        if j > start { Some(j) } else { None }
    }

    /// Template: /[`}](?:[^`\\$]|\\[^]|\$(?!\{))*(`|\$\{)?/
    /// Returns (end, kind) where kind is 0 = closed with backtick, 1 = ${.
    fn scan_template(&self, start: usize) -> Option<(usize, u8)> {
        let c0 = self.ch(start);
        if c0 != b'`' as u16 && c0 != b'}' as u16 {
            return None;
        }
        let mut i = start + 1;
        while i < self.len() {
            let c = self.ch(i);
            if c == b'`' as u16 {
                return Some((i + 1, 0));
            }
            if c == b'\\' as u16 {
                let (_, w) = self.cp(i + 1);
                i += 1 + w;
                continue;
            }
            if c == b'$' as u16 && self.ch(i + 1) == b'{' as u16 {
                return Some((i + 2, 1));
            }
            i += 1;
        }
        Some((i, 2)) // unterminated
    }

    fn scan_whitespace(&self, start: usize) -> Option<usize> {
        let mut i = start;
        while i < self.len() {
            let (cp, w) = self.cp(i);
            let ws = matches!(cp, 0x09 | 0x0B | 0x0C | 0xFEFF)
                || (cp == 0x20)
                || (cp > 0x7F
                    && char::from_u32(cp)
                        .map(|c| {
                            c.is_whitespace()
                                && cp != 0x0A
                                && cp != 0x0D
                                && cp != 0x2028
                                && cp != 0x2029
                        })
                        .unwrap_or(false));
            if !ws {
                break;
            }
            i += w;
        }
        if i > start { Some(i) } else { None }
    }

    fn scan_line_terminator(&self, start: usize) -> Option<usize> {
        let c = self.ch(start);
        if c == b'\r' as u16 {
            if self.ch(start + 1) == b'\n' as u16 {
                Some(start + 2)
            } else {
                Some(start + 1)
            }
        } else if c == b'\n' as u16 || c == 0x2028 || c == 0x2029 {
            Some(start + 1)
        } else {
            None
        }
    }

    fn scan_multi_line_comment(&self, start: usize) -> Option<(usize, bool)> {
        if self.ch(start) != b'/' as u16 || self.ch(start + 1) != b'*' as u16 {
            return None;
        }
        let mut i = start + 2;
        while i < self.len() {
            if self.ch(i) == b'*' as u16 && self.ch(i + 1) == b'/' as u16 {
                return Some((i + 2, true));
            }
            i += 1;
        }
        Some((i, false))
    }

    fn scan_single_line_comment(&self, start: usize) -> Option<usize> {
        if self.ch(start) != b'/' as u16 || self.ch(start + 1) != b'/' as u16 {
            return None;
        }
        let mut i = start + 2;
        while i < self.len() {
            let c = self.ch(i);
            if c == b'\n' as u16 || c == b'\r' as u16 || c == 0x2028 || c == 0x2029 {
                break;
            }
            i += 1;
        }
        Some(i)
    }

    /// Advance past one token; returns None at end of input.
    pub fn next_token(&mut self) -> Option<Token> {
        if self.pos >= self.len() {
            return None;
        }
        let start = self.pos;

        match self.mode_tag() {
            TAG_JS | TAG_JS_NON_EXPRESSION_PAREN | TAG_INTERPOLATION_IN_TEMPLATE => {
                // regex literal?
                if self.ch(start) == b'/' as u16
                    && (self.tokens_preceding_expression()
                        || Self::keyword_with_expression_after(&self.last_significant_token))
                    && let Some((end, closed)) = self.scan_regex(start)
                {
                    let value = self.slice(start, end);
                    self.pos = end;
                    self.last_significant_token = value.clone();
                    self.postfix_inc_dec = true;
                    return Some(Token {
                        ty: TokenType::RegularExpressionLiteral,
                        value,
                        closed: Some(closed),
                    });
                }

                // comments must be tried before the punctuator, since `//`
                // and `/*` would otherwise scan as division/`*`
                if let Some((end, closed)) = self.scan_multi_line_comment(start) {
                    let value = self.slice(start, end);
                    self.pos = end;
                    if value.contains('\n')
                        || value.contains('\r')
                        || value.contains('\u{2028}')
                        || value.contains('\u{2029}')
                    {
                        self.postfix_inc_dec = false;
                        if Self::keyword_with_no_line_terminator_after(&self.last_significant_token)
                        {
                            self.last_significant_token = TOK_NO_LINE_TERMINATOR_HERE.to_string();
                        }
                    }
                    return Some(Token {
                        ty: TokenType::MultiLineComment,
                        value,
                        closed: Some(closed),
                    });
                }
                if let Some(end) = self.scan_single_line_comment(start) {
                    let value = self.slice(start, end);
                    self.pos = end;
                    self.postfix_inc_dec = false;
                    return Some(Token {
                        ty: TokenType::SingleLineComment,
                        value,
                        closed: None,
                    });
                }

                // punctuator
                if let Some((end, punct)) = self.scan_punctuator(start) {
                    let mut next_last = punct.to_string();
                    match punct {
                        "(" => {
                            if self.last_significant_token == TOK_NON_EXPRESSION_PAREN_KEYWORD {
                                self.stack.push(Mode {
                                    tag: TAG_JS_NON_EXPRESSION_PAREN,
                                    nesting: self.paren_nesting,
                                });
                            }
                            self.paren_nesting += 1;
                            self.postfix_inc_dec = false;
                        }
                        ")" => {
                            self.paren_nesting = self.paren_nesting.saturating_sub(1);
                            self.postfix_inc_dec = true;
                            if self.mode_tag() == TAG_JS_NON_EXPRESSION_PAREN
                                && self.paren_nesting == self.mode_nesting()
                            {
                                self.stack.pop();
                                next_last = TOK_NON_EXPRESSION_PAREN_END.to_string();
                                self.postfix_inc_dec = false;
                            }
                        }
                        "{" => {
                            let is_expression = !self.tokens_not_preceding_object_literal()
                                && (self.tokens_preceding_expression()
                                    || Self::keyword_with_expression_after(
                                        &self.last_significant_token,
                                    ));
                            self.braces.push(is_expression);
                            self.postfix_inc_dec = false;
                        }
                        "}" => {
                            if self.mode_tag() == TAG_INTERPOLATION_IN_TEMPLATE
                                && self.braces.len() == self.mode_nesting()
                                && let Some((end, kind)) = self.scan_template(start)
                            {
                                let value = self.slice(start, end);
                                self.pos = end;
                                if kind == 1 {
                                    self.last_significant_token =
                                        TOK_INTERPOLATION_IN_TEMPLATE.to_string();
                                    self.postfix_inc_dec = false;
                                    return Some(Token {
                                        ty: TokenType::TemplateMiddle,
                                        value,
                                        closed: None,
                                    });
                                } else {
                                    self.stack.pop();
                                    self.postfix_inc_dec = true;
                                    return Some(Token {
                                        ty: TokenType::TemplateTail,
                                        value,
                                        closed: Some(kind == 0),
                                    });
                                }
                            }
                            self.postfix_inc_dec = self.braces.pop().unwrap_or(false);
                            next_last = if self.postfix_inc_dec {
                                TOK_EXPRESSION_BRACE_END.to_string()
                            } else {
                                "}".to_string()
                            };
                        }
                        "]" => {
                            self.postfix_inc_dec = true;
                        }
                        "++" | "--" => {
                            next_last = if self.postfix_inc_dec {
                                TOK_POSTFIX_INC_DEC.to_string()
                            } else {
                                TOK_UNARY_INC_DEC.to_string()
                            };
                        }
                        "<" => {
                            self.postfix_inc_dec = false;
                        }
                        _ => {
                            self.postfix_inc_dec = false;
                        }
                    }
                    self.pos = end;
                    self.last_significant_token = next_last;
                    return Some(Token {
                        ty: TokenType::Punctuator,
                        value: punct.to_string(),
                        closed: None,
                    });
                }

                // identifier / keyword
                if let Some(end) = self.scan_identifier(start) {
                    let value = self.slice(start, end);
                    let mut next_last = value.clone();
                    match value.as_str() {
                        "for" | "if" | "while" | "with"
                            if self.last_significant_token != "."
                                && self.last_significant_token != "?." =>
                        {
                            next_last = TOK_NON_EXPRESSION_PAREN_KEYWORD.to_string();
                        }
                        _ => {}
                    }
                    self.pos = end;
                    self.last_significant_token = next_last;
                    self.postfix_inc_dec = !Self::keyword_with_expression_after(&value);
                    return Some(Token {
                        ty: TokenType::IdentifierName,
                        value,
                        closed: None,
                    });
                }

                // string
                if let Some((end, closed)) = self.scan_string(start) {
                    let value = self.slice(start, end);
                    self.pos = end;
                    self.last_significant_token = value.clone();
                    self.postfix_inc_dec = true;
                    return Some(Token {
                        ty: TokenType::StringLiteral,
                        value,
                        closed: Some(closed),
                    });
                }

                // numeric
                if let Some(end) = self.scan_numeric(start) {
                    let value = self.slice(start, end);
                    self.pos = end;
                    self.last_significant_token = value.clone();
                    self.postfix_inc_dec = true;
                    return Some(Token {
                        ty: TokenType::NumericLiteral,
                        value,
                        closed: None,
                    });
                }

                // template
                if self.ch(start) == b'`' as u16
                    && let Some((end, kind)) = self.scan_template(start)
                {
                    let value = self.slice(start, end);
                    self.pos = end;
                    if kind == 1 {
                        self.last_significant_token = TOK_INTERPOLATION_IN_TEMPLATE.to_string();
                        self.stack.push(Mode {
                            tag: TAG_INTERPOLATION_IN_TEMPLATE,
                            nesting: self.braces.len(),
                        });
                        self.postfix_inc_dec = false;
                        return Some(Token {
                            ty: TokenType::TemplateHead,
                            value,
                            closed: None,
                        });
                    } else {
                        self.postfix_inc_dec = true;
                        return Some(Token {
                            ty: TokenType::NoSubstitutionTemplate,
                            value,
                            closed: Some(kind == 0),
                        });
                    }
                }
                // fall through to whitespace etc.
                // private identifier (#name) — upstream js-tokens matches these
                // (PrivateIdentifier); the prawna-min minifier emits class
                // private methods, so the packer must lex them (found at scale)
                if self.ch(start) == b'#' as u16 {
                    let mut end = start + 1;
                    while end < self.units.len() {
                        let (cp, w) = self.cp(end);
                        if end > start + 1 && is_id_continue_cp(cp) {
                            end += w;
                        } else if end == start + 1 && is_id_start_cp(cp) {
                            end += w;
                        } else {
                            break;
                        }
                    }
                    if end > start + 1 {
                        let value = self.slice(start, end);
                        self.pos = end;
                        self.last_significant_token = value.clone();
                        self.postfix_inc_dec = true;
                        return Some(Token {
                            ty: TokenType::PrivateIdentifier,
                            value,
                            closed: None,
                        });
                    }
                }
            }

            _ => {}
        }

        // whitespace
        if let Some(end) = self.scan_whitespace(start) {
            let value = self.slice(start, end);
            self.pos = end;
            return Some(Token {
                ty: TokenType::WhiteSpace,
                value,
                closed: None,
            });
        }

        // line terminator
        if let Some(end) = self.scan_line_terminator(start) {
            let value = self.slice(start, end);
            self.pos = end;
            self.postfix_inc_dec = false;
            if Self::keyword_with_no_line_terminator_after(&self.last_significant_token) {
                self.last_significant_token = TOK_NO_LINE_TERMINATOR_HERE.to_string();
            }
            return Some(Token {
                ty: TokenType::LineTerminatorSequence,
                value,
                closed: None,
            });
        }

        // invalid: one code point
        let (cp, w) = self.cp(start);
        let value = char::from_u32(cp)
            .map(|c| c.to_string())
            .unwrap_or_default();
        self.pos = start + w;
        self.last_significant_token = value.clone();
        self.postfix_inc_dec = false;
        Some(Token {
            ty: TokenType::Invalid,
            value,
            closed: None,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tokenize(input: &str) -> Vec<Token> {
        let mut s = Scanner::new(input);
        let mut out = Vec::new();
        while let Some(t) = s.next_token() {
            out.push(t);
        }
        out
    }

    fn sig_types(input: &str) -> Vec<TokenType> {
        tokenize(input)
            .into_iter()
            .filter(|t| {
                !matches!(
                    t.ty,
                    TokenType::WhiteSpace
                        | TokenType::LineTerminatorSequence
                        | TokenType::SingleLineComment
                        | TokenType::MultiLineComment
                )
            })
            .map(|t| t.ty)
            .collect()
    }

    #[test]
    fn basic_tokens() {
        let ts = sig_types("const x = 1 + 'a';");
        assert_eq!(
            ts,
            vec![
                TokenType::IdentifierName,
                TokenType::IdentifierName,
                TokenType::Punctuator,
                TokenType::NumericLiteral,
                TokenType::Punctuator,
                TokenType::StringLiteral,
                TokenType::Punctuator,
            ]
        );
    }

    #[test]
    fn regex_vs_division() {
        // after identifier: division
        let ts = sig_types("a / b");
        assert_eq!(
            ts,
            vec![
                TokenType::IdentifierName,
                TokenType::Punctuator,
                TokenType::IdentifierName
            ]
        );
        // after `=`: regex
        let ts = sig_types("x = /ab+c/g;");
        assert!(ts.contains(&TokenType::RegularExpressionLiteral));
    }

    #[test]
    fn templates() {
        let ts = sig_types("`a${b}c`");
        assert_eq!(
            ts,
            vec![
                TokenType::TemplateHead,
                TokenType::IdentifierName,
                TokenType::TemplateTail,
            ]
        );
    }

    #[test]
    fn regex_with_class_and_slash() {
        // flags are part of the regex token in js-tokens, so `y` is consumed
        let ts = sig_types("x=/[a\\/]+/y;");
        assert_eq!(
            ts,
            vec![
                TokenType::IdentifierName,
                TokenType::Punctuator,
                TokenType::RegularExpressionLiteral,
                TokenType::Punctuator,
            ]
        );
    }

    #[test]
    fn comments_and_newlines() {
        let toks = tokenize("a /* x */ // y\nb");
        let tys: Vec<_> = toks.iter().map(|t| t.ty).collect();
        assert!(tys.contains(&TokenType::MultiLineComment));
        assert!(tys.contains(&TokenType::SingleLineComment));
        assert!(tys.contains(&TokenType::LineTerminatorSequence));
    }
}
