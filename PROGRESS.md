# Prawna — implementation progress and gotchas

Living document. Append entries at the top of each section as work lands;
`PLAN.md` holds the approved design and is not edited for status.

Current phase: Phase 1 — Compression economics are real (proof landed;
benchmark below, pending your sign-off before moving to Phase 2).

## Cost basis (decision D-5)

- ETH/USD snapshot: not yet recorded. Record price, source, and timestamp here
  at project start (first publish test), then freeze it.
- Base base fee: priced at the Anvil fork's pinned block; fork block number not
  yet pinned.

## Phase status

| Phase | State | Proof |
|---|---|---|
| 1 Compression economics are real | proof landed | see below |
| 2 The minifier shrinks the graph | not started | — |
| 3 The loader runs a graph off-chain | not started | — |
| 4 The Gateway serves a chunk on a Base fork | not started | — |
| 5 One command from app to chain | not started | — |
| 6 It holds at scale | not started | — |

## Phase 1 proof (2026-12-01)

Tracer bullet and full port landed in `crates/prawna-roll` +
`crates/prawna-roll-cli`. Benchmark on a generated 1.19 MB bundle
(2400 repeated CommonJS-style modules), `-O1`, Apple Silicon, release build:

| Metric | JS upstream 2.1.0 | Rust port |
|---|---|---|
| wall time | 26.3 s | 14.1 s |
| output size | 12709 B | 12571 B |
| decodes + runs | yes | yes |

Speed 1.9×, ratio 1.1% smaller (noise-level, both within estimator variance).
The speed win is modest at -O1 because the search is only ~30 evaluations and
the model core dominates; the rayon-parallel search pays off more at -O2.
Acceptance status: round trip ✓, speed ahead ✓, ratio at parity ✓.

## Future work — Phase 1 optimization tuning

Leads recorded 2026-12-01 so they are not lost. None are started. Revisit
only if Phase 6 misses its gas targets due to byte count, or if compression
speed becomes the pipeline bottleneck; profile first, then pick from this
list in the order shown.

1. **Profile before tuning.** At -O1 the model core dominates; at -O2 the
   balance between model, ANS encode, and DEFLATE estimation is unmeasured.
   Get a flamegraph before touching any of the below.
2. **Adaptive search.** Our -O2 is a fixed geometric/linear probe sweep;
   upstream's is an adaptive ternary narrowing (~300 evaluations). Port the
   narrowing as batched parallel rounds (evaluate 4 probe points per round
   with rayon, narrow, repeat) for better optima on non-unimodal surfaces.
3. **Model hot-loop specialization.** Upstream JIT-compiles a WASM runner per
   `contextItemShift`. The Rust equivalent: monomorphize the predict/update
   loop over (precision, count width) with const generics, SoA layout of
   predictions+counts, and unchecked indexing where the proof in
   `model.rs` already guarantees bounds.
4. **Context-array pooling.** Upstream's `ResourcePool` reuses the ~150 MB
   context arrays across search evaluations; we allocate and memset fresh
   `Vec`s per evaluation. Pool them across evaluations if profiling shows
   the memset matters at high context_bits.
5. **Parallel annealing chains.** Selector annealing is sequential per
   chain, but N chains at different seeds/temperatures can run in parallel
   and merge best. Upstream also has an unused `taboo` map — taboo
   diversification is untried on both sides.
6. **Exact size scoring.** The DEFLATE estimator caps at 2583 chars and our
   >2583 path sums window estimates (approximate). Swap in real DEFLATE
   (`miniz_oxide`) or zopfli for exact scores at the cost of speed.
7. **Ratio leads (wire format v2, free under D-1).** Lift
   AUTO_SELECTOR_LIMIT past 512 with a different selector encoding; up to
   64 sparse selectors; base-91 output alphabet instead of 6-bit;
   embed context_bits in the payload to skip decoder-side recomputation;
   use the model's existing `preset` support as a dictionary.
8. **Continuous mode.** Upstream's `-OO` runs until interrupted and keeps
   the best; trivial to add, useful for final releases.

## Gotchas found

- 2026-12-01 (Phase 1): upstream Roadroller 2.1.0 is MIT licensed (verified in
  the npm tarball). Attribution lives in `NOTICE.md`; every ported source file
  carries a header comment. Watch item closed.
- 2026-12-01 (Phase 1): `Packer::prepareText` upstream uses the JS idiom
  `unescape(encodeURIComponent(text))` to get UTF-8 bytes as latin-1; the
  port does `text.into_bytes()` then maps bytes to chars — same result.
- 2026-12-01 (Phase 1): upstream 2.1.0 `makeCharClass` calls
  `ranges.push(ranges.unshift())`, which is a no-op plus a stray length
  element in the array (harmless because of how it is consumed). The port
  does the intended shift-to-end instead; flagged in case byte-parity with
  upstream output is ever needed.
- 2026-12-01 (Phase 1): the js-tokens regexes use `\p{ID_Start}` /
  `\p{ID_Continue}` and `\p{Zs}`, which Rust's regex crate lacks. The
  tokenizer is hand-rolled over UTF-16 code units (matching JS string
  semantics) with `unicode-ident` for XID classes. First port missed `*` in
  the single-char punctuator set; a 1.2 MB input caught it, unit tests did
  not. Lesson: test the tokenizer against large real bundles early.
- 2026-12-01 (Phase 1): JS `String.fromCharCode(...arr)` spreads fail above
  ~65k elements; inputs past that threshold are UTF-8 encoded and decoded
  with `TextDecoder` in the emitted decoder, same as upstream.
- 2026-12-01 (Phase 1): upstream's optimizer uses `Math.random()` for
  selector annealing and random selector padding; the port uses a seeded
  xorshift64* (`--seed`) so runs are reproducible cross-machine.
- SWC `Ident` hygiene: key all bookkeeping by `Ident`, never flattened
  `String`, per `AGENTS.md`. (Applies from Phase 2 onward.)
- Cargo patches: check parent directories for `.cargo/config.toml` before
  adding any; none existed at repo creation (2026-12-01).
- Fixture app: Safe web client snapshot (decision D-3) needs its chain
  dependencies stubbed or pointed at the fork.
- llmtrim compresses tool output; append unique comments to code lines only if
  compression corrupts them (`AGENTS.md`).

## Session log

- 2026-12-01: `PLAN.md` drafted, reviewed, and approved with decisions D-1
  (versioned wire format), D-2 (names stand), D-3 (Safe web client fixture),
  D-4 (UUPS), D-5 (ETH/USD snapshot + pinned base fee). `PROGRESS.md` opened.
- 2026-12-01: Phase 1 implemented. Roadroller 2.1.0 ported to Rust
  (`prawna-roll` library + `prawna-roll-cli`): rANS coder, context-mixing
  model, js-tokens tokenizer, JS preparation/abbreviation, decoder emission
  (wire format v1 == upstream), DEFLATE size estimator, and a rayon-parallel
  parameter search with a seeded RNG. 15 unit tests pass; end-to-end round
  trip verified in Node on a 444 B app and a 1.19 MB bundle; benchmark
  recorded above. Wire format versioned via `do_pack::FORMAT_VERSION` (D-1).
