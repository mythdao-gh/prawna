// rANS encoder/decoder, ported from Roadroller 2.1.0 (MIT, Kang Seonghoon).
// See NOTICE.md. Roughly based on https://github.com/rygorous/ryg_rans/blob/master/rans_byte.h

/// This is slightly configurable upstream (ryg_rans equivalent would be 31),
/// but fixed here as upstream does.
pub const ANS_BITS: u32 = 28;

// returns clamp(0, floor(log2(x/y)), 31) where x and y are integers.
// not prone to floating point errors.
pub fn floor_log2(x: u64, mut y: u64) -> u32 {
    let mut n = 0;
    if x >= y * 65536 {
        y *= 65536;
        n += 16;
    }
    if x >= y * 256 {
        y *= 256;
        n += 8;
    }
    if x >= y * 16 {
        y *= 16;
        n += 4;
    }
    if x >= y * 4 {
        y *= 4;
        n += 2;
    }
    if x >= y * 2 {
        n += 1;
    }
    let _ = x;
    n
}

// returns clamp(1, ceil(log2(x/y)), 32) where x and y are integers.
pub fn ceil_log2(x: u64, mut y: u64) -> u32 {
    let mut n = 1;
    if x > y * 65536 {
        y *= 65536;
        n += 16;
    }
    if x > y * 256 {
        y *= 256;
        n += 8;
    }
    if x > y * 16 {
        y *= 16;
        n += 4;
    }
    if x > y * 4 {
        y *= 4;
        n += 2;
    }
    if x > y * 2 {
        n += 1;
    }
    n
}

// returns (m, e, m * 10^e) where (m-1) * 10^e < v <= m * 10^e, m < 100 and m mod 10 != 0.
// therefore `MeN` is an upper bound approximation with ~2 significant digits.
pub fn approximate_with_two_sig_digits(v: u64) -> (u64, u32, u64) {
    if v == 0 {
        return (0, 0, 0);
    }
    let mut exp = 0u32;
    let mut tens = 1u64;
    while v >= tens * 100 {
        exp += 1;
        tens *= 10;
    }
    let mut mant = v.div_ceil(tens);
    if mant.is_multiple_of(10) {
        mant /= 10;
        exp += 1;
        tens *= 10;
    }
    (mant, exp, mant * tens)
}

#[derive(Debug, Clone)]
pub struct AnsOutput {
    pub state: u64,
    pub buf: Vec<u64>,
}

pub struct AnsEncoder {
    precision: u32,
    /// the number of output bits, or -(the number of output symbols) if negative
    out_bits: i32,
    /// the bits and corresponding frequencies to be written, in input order
    input: Vec<(u32, u32)>,
    finished: bool,
}

impl AnsEncoder {
    pub fn new(out_bits: i32, precision: u32) -> Self {
        AnsEncoder {
            precision,
            out_bits,
            input: Vec::new(),
            finished: false,
        }
    }

    pub fn write_bit(&mut self, bit: u32, predicted_freq: u32) {
        assert!(bit <= 1, "AnsEncoder.write_bit: bad bit");
        assert!(
            (predicted_freq as u64) < (1u64 << self.precision),
            "AnsEncoder.write_bit: bad predicted_freq"
        );
        assert!(!self.finished, "AnsEncoder.write_bit: already finished");
        self.input.push((bit, predicted_freq));
    }

    pub fn finish(mut self) -> AnsOutput {
        assert!(!self.finished, "AnsEncoder.finish: already finished");
        self.finished = true;

        let out_symbols: u64 = if self.out_bits < 0 {
            (-self.out_bits) as u64
        } else {
            1u64 << self.out_bits
        };

        let mut state: u64 = 1u64 << (ANS_BITS - ceil_log2(out_symbols, 1));

        let mut buf: Vec<u64> = Vec::new();
        let prob_scale = self.precision + 1;
        let state_shift = ANS_BITS - ceil_log2(out_symbols, 1) - prob_scale;
        for &(bit, predicted_freq) in self.input.iter().rev() {
            // example: if precision=2, freq={0, 1, 2, 3} map to prob={1/8, 3/8, 5/8, 7/8}.
            // this adjustment is used to avoid the probability of exactly 0 or 1.
            let prob = ((predicted_freq as u64) << 1) | 1;

            let (start, size) = if bit != 0 {
                (0u64, prob)
            } else {
                (prob, (1u64 << prob_scale) - prob)
            };

            // renormalize
            let max_state = (size * out_symbols) << state_shift;
            while state >= max_state {
                buf.push(state % out_symbols);
                state /= out_symbols;
            }

            // add the bit to the state
            state = ((state / size) << prob_scale) + state % size + start;
            assert!(state < 0x8000_0000, "AnsEncoder.finish: state overflow");
        }

        buf.reverse();
        AnsOutput { state, buf }
    }
}

pub struct AnsDecoder<'a> {
    state: u64,
    buf: &'a [u64],
    offset: usize,
    precision: u32,
    out_symbols: u64,
    renorm_limit: u64,
}

impl<'a> AnsDecoder<'a> {
    pub fn new(output: &'a AnsOutput, out_bits: i32, precision: u32) -> Self {
        let out_symbols: u64 = if out_bits < 0 {
            (-out_bits) as u64
        } else {
            1u64 << out_bits
        };
        AnsDecoder {
            state: output.state,
            buf: &output.buf,
            offset: 0,
            precision,
            out_symbols,
            renorm_limit: 1u64 << (ANS_BITS - ceil_log2(out_symbols, 1)),
        }
    }

    pub fn read_bit(&mut self, predicted_freq: u32) -> u32 {
        let prob = ((predicted_freq as u64) << 1) | 1;
        let prob_scale = self.precision + 1;

        let rem = self.state & ((1u64 << prob_scale) - 1);
        let bit = if rem < prob { 1u32 } else { 0u32 };

        let (start, size) = if bit != 0 {
            (0u64, prob)
        } else {
            (prob, (1u64 << prob_scale) - prob)
        };

        self.state = size * (self.state >> prob_scale) + rem - start;

        // renormalize
        while self.state < self.renorm_limit {
            assert!(
                self.offset < self.buf.len(),
                "AnsDecoder.read_bit: out of buffer bounds"
            );
            self.state *= self.out_symbols;
            self.state += self.buf[self.offset] % self.out_symbols;
            self.offset += 1;
        }

        bit
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn log2_helpers() {
        assert_eq!(floor_log2(1, 1), 0);
        assert_eq!(floor_log2(2, 1), 1);
        assert_eq!(floor_log2(3, 1), 1);
        assert_eq!(ceil_log2(1, 1), 1);
        assert_eq!(ceil_log2(2, 1), 1);
        assert_eq!(ceil_log2(3, 1), 2);
        assert_eq!(ceil_log2(64, 1), 6);
    }

    #[test]
    fn approx_two_sig_digits() {
        assert_eq!(approximate_with_two_sig_digits(0), (0, 0, 0));
        assert_eq!(approximate_with_two_sig_digits(12345678), (13, 6, 13000000));
        assert_eq!(
            approximate_with_two_sig_digits(60_000_000),
            (6, 7, 60000000)
        );
    }

    #[test]
    fn ans_round_trip() {
        let mut enc = AnsEncoder::new(6, 16);
        let mut bits = Vec::new();
        let mut rng: u64 = 0x12345678;
        for _ in 0..10000 {
            rng = rng.wrapping_mul(6364136223846793005).wrapping_add(1);
            let bit = (rng >> 63) as u32;
            let freq = ((rng >> 32) as u32) % (1 << 16);
            enc.write_bit(bit, freq);
            bits.push((bit, freq));
        }
        let out = enc.finish();
        let mut dec = AnsDecoder::new(&out, 6, 16);
        for (bit, freq) in bits {
            assert_eq!(dec.read_bit(freq), bit);
        }
    }
}
