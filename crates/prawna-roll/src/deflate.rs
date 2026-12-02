// Simulated DEFLATE size estimator, ported from Roadroller 2.1.0
// (MIT, Kang Seonghoon), itself adapted from stb_image_write.h. See NOTICE.md.
//
// Only used to score decoder variants during the search, so exactness only
// matters relative to other variants.

/// Estimate the deflated size in bytes of `s` (latin-1-ish; callers guarantee
/// length <= 2583 and no chars above U+00FF).
pub fn estimate_deflated_size(s: &str) -> usize {
    debug_assert!(s.len() <= 2583);
    debug_assert!(s.is_ascii() || s.chars().all(|c| (c as u32) <= 0xFF));
    let bytes: Vec<u8> = s.chars().map(|c| c as u8).collect();

    // we don't really output the correct DEFLATE stream, so as long as we can
    // calculate correct frequencies we can reorder symbols in any order
    let mut symbols: Vec<u32> = vec![256];
    let mut distances: Vec<u32> = Vec::new();
    let mut extra_bits: u64 = 0;

    let mut past_matches: std::collections::HashMap<[u8; 3], Vec<usize>> =
        std::collections::HashMap::new();
    let match_len = |i: usize, j: usize| -> usize {
        let mut len = 0;
        while len < 258
            && i + len < bytes.len()
            && j + len < bytes.len()
            && bytes[i + len] == bytes[j + len]
        {
            len += 1;
        }
        len
    };
    const MIN_MATCH: usize = 3;

    let mut i = 0usize;
    'next: while i + MIN_MATCH < bytes.len() {
        let mut best_len = MIN_MATCH;
        let mut best_off: Option<usize> = None;

        let key = [bytes[i], bytes[i + 1], bytes[i + 2]];
        let matches = past_matches.entry(key).or_default();
        for &off in matches.iter() {
            // due to the limited input size we can never go past the match window
            let len = match_len(i, off);
            if best_len < len {
                best_len = len;
                best_off = Some(off);
            }
        }
        matches.push(i);

        if best_off.is_none() {
            symbols.push(bytes[i] as u32);
            i += 1;
            continue;
        }

        // lazy match: if we delay the start of match a bit and
        // get a better match then ignore the current match
        if i + 1 + MIN_MATCH < bytes.len() {
            let key1 = [bytes[i + 1], bytes[i + 2], bytes[i + 3]];
            if let Some(matches1) = past_matches.get(&key1) {
                for &off in matches1.iter() {
                    if best_len < match_len(i + 1, off) {
                        symbols.push(bytes[i] as u32);
                        i += 1;
                        continue 'next;
                    }
                }
            }
        }

        // match: emit a length symbol and a distance symbol
        let mut len = best_len as i32 - 3;
        let mut dist = (i - best_off.unwrap()) as i32 - 1;
        let mut len_code = 0usize;
        while len_code < 28 {
            let len_extra_bits = if len_code >= 4 {
                (len_code - 4) >> 2
            } else {
                0
            };
            len -= 1 << len_extra_bits;
            if len < 0 {
                break;
            }
            len_code += 1;
        }
        let mut dist_code = 0usize;
        while dist_code < 29 {
            let dist_extra_bits = if dist_code >= 2 {
                (dist_code - 2) >> 1
            } else {
                0
            };
            dist -= 1 << dist_extra_bits;
            if dist < 0 {
                break;
            }
            dist_code += 1;
        }
        symbols.push(257 + len_code as u32);
        distances.push(dist_code as u32);
        extra_bits += (if len_code < 28 {
            (len_code as u64).saturating_sub(4) >> 2
        } else {
            0
        }) + ((dist_code as u64).saturating_sub(2) >> 1);
        i += best_len;
    }
    while i < bytes.len() {
        symbols.push(bytes[i] as u32);
        i += 1;
    }

    // canonical Huffman tree for given codes -> (# of bits used, code lengths)
    fn build_huffman(codes: &[u32]) -> (u64, Vec<u32>) {
        let mut freqs: std::collections::BTreeMap<u32, u64> = std::collections::BTreeMap::new();
        for &code in codes {
            *freqs.entry(code).or_default() += 1;
        }

        // forest of (tree, freq); trees are nested boxes
        #[derive(Debug)]
        enum Tree {
            Leaf(u32),
            Node(Box<Tree>, Box<Tree>),
        }
        let mut forest: Vec<(Tree, u64)> =
            freqs.iter().map(|(&c, &n)| (Tree::Leaf(c), n)).collect();
        while forest.len() > 1 {
            // sort by (freq desc, then a deterministic tiebreak on min symbol)
            fn min_sym(t: &Tree) -> u32 {
                match t {
                    Tree::Leaf(c) => *c,
                    Tree::Node(a, b) => min_sym(a).min(min_sym(b)),
                }
            }
            forest.sort_by(|(a, na), (b, nb)| nb.cmp(na).then_with(|| min_sym(a).cmp(&min_sym(b))));
            let (a, na) = forest.pop().unwrap();
            let (b, nb) = forest.pop().unwrap();
            forest.push((Tree::Node(Box::new(a), Box::new(b)), na + nb));
        }

        let mut lengths: Vec<u32> = vec![0; 288];
        let mut bits: u64 = 0;
        fn recur(
            t: &Tree,
            len: u32,
            freqs: &std::collections::BTreeMap<u32, u64>,
            lengths: &mut Vec<u32>,
            bits: &mut u64,
        ) {
            match t {
                Tree::Node(a, b) => {
                    recur(a, len + 1, freqs, lengths, bits);
                    recur(b, len + 1, freqs, lengths, bits);
                }
                Tree::Leaf(c) => {
                    lengths[*c as usize] = len;
                    *bits += len as u64 * freqs[c];
                }
            }
        }
        if let Some((tree, _)) = forest.first() {
            recur(tree, 0, &freqs, &mut lengths, &mut bits);
        }
        (bits, lengths)
    }

    let (symbol_bits, symbol_lengths) = build_huffman(&symbols);
    let (dist_bits, dist_lengths) = build_huffman(&distances);

    // canonical Huffman tree is encoded in another Huffman code
    let mut tree_codes: Vec<u32> = Vec::new();
    let mut tree_extra_bits: u64 = 0;
    let mut last_len: i32 = -1;
    let mut last_run: i32 = 0;
    for len_raw in symbol_lengths
        .iter()
        .chain(dist_lengths.iter())
        .copied()
        .chain(std::iter::once(u32::MAX))
    // sentinel flushes the last run
    {
        let len: i32 = if len_raw == u32::MAX {
            -1
        } else {
            len_raw as i32
        };
        if len == last_len {
            last_run += 1;
        } else {
            while last_run >= if last_len > 0 { 4 } else { 3 } {
                let (code, code_extra_bits, max_run) = if last_len > 0 {
                    (16u32, 2u64, 7i32)
                } else if last_run < 11 {
                    (17u32, 3u64, 10i32)
                } else {
                    (18u32, 7u64, 138i32)
                };
                if last_len > 0 {
                    tree_codes.push(last_len as u32);
                }
                tree_codes.push(code);
                tree_extra_bits += code_extra_bits;
                last_run -= max_run;
            }
            while last_run > 0 {
                tree_codes.push(last_len.max(0) as u32);
                last_run -= 1;
            }
            last_len = len;
            last_run = 1;
        }
    }
    let (tree_bits, _) = build_huffman(&tree_codes);

    const CLEN_ORDER: [u32; 19] = [
        4, 18, 16, 14, 12, 10, 8, 6, 5, 7, 9, 11, 13, 15, 17, 19, 1, 2, 3,
    ];
    let max_tree_code = tree_codes.iter().copied().max().unwrap_or(0);

    let dynamic_huffman_bits: u64 = 17
        + 3 * CLEN_ORDER[max_tree_code as usize] as u64
        + tree_bits
        + tree_extra_bits
        + symbol_bits
        + dist_bits
        + extra_bits;
    let fixed_huffman_bits: u64 = 3
        + symbols
            .iter()
            .map(|&code| {
                if code < 144 {
                    8u64
                } else if code < 256 {
                    9
                } else if code < 280 {
                    7
                } else {
                    8
                }
            })
            .sum::<u64>()
        + 5 * distances.len() as u64
        + extra_bits;
    let uncompressed_bits: u64 = 40 + 8 * bytes.len() as u64;

    let best_bits = dynamic_huffman_bits
        .min(fixed_huffman_bits)
        .min(uncompressed_bits);
    ((best_bits + 7) >> 3) as usize
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn estimate_small() {
        // sanity: repeated text compresses better than the same length of noise
        let repeated = "for(for(for(for(for(for(".to_string();
        let noise = "a9$Qz!b8#Wx7&cV6@dN5%eM4".to_string();
        assert!(estimate_deflated_size(&repeated) < estimate_deflated_size(&noise));
    }
}
