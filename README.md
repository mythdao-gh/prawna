# prawna

A toolkit for serving heavily compressed web apps, on-chain or off. See
[`PLAN.md`](PLAN.md) for the approved design and [`PROGRESS.md`](PROGRESS.md)
for implementation state.

## Crates

- `prawna-roll` — a Rust port of Roadroller (context-mixing JS compressor),
  with a versioned wire format and a multithreaded parameter search.
- `prawna-roll-cli` — command line interface and benchmark harness.
- `prawna-min` — aggressive JS minifier: property shrinking / `#private` /
  short names (pobf machinery as a minification variant), function-body
  dedup, and hoisting passes, composed with SWC compress+mangle.
- `prawna-min-cli` — command line interface.

## Packages

- `@prawna/loader` — ESM-to-custom-loader layer: transforms a minified
  module graph into content-addressed chunks loaded through a pluggable
  Helper (in-memory by default, chain provider in Phase 4).

Design and status docs: [`PLAN.md`](PLAN.md), [`PROGRESS.md`](PROGRESS.md),
[`OPTIMIZATION.md`](OPTIMIZATION.md) (on-chain cost subplans).

## Requirements

- Rust (stable), Node.js (for the end-to-end decode tests), Foundry (later phases).
