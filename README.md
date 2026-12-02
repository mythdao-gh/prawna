# prawna

A toolkit for serving heavily compressed web apps, on-chain or off. See
[`PLAN.md`](PLAN.md) for the approved design and [`PROGRESS.md`](PROGRESS.md)
for implementation state.

## Crates

- `prawna-roll` — a Rust port of Roadroller (context-mixing JS compressor),
  with a versioned wire format and a multithreaded parameter search.
- `prawna-roll-cli` — command line interface and benchmark harness.

## Requirements

- Rust (stable), Node.js (for the end-to-end decode tests), Foundry (later phases).
