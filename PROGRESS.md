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
