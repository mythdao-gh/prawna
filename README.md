# prawna

A toolkit for serving heavily compressed web apps — on-chain, on IPFS, or off.

Prawna takes a JS/TS module graph and runs it through a full delivery pipeline:
an aggressive minifier, a content-addressed module loader, a context-mixing
compressor (a Rust port of Roadroller), and optional on-chain or IPFS hosting
in which the payload is committed by a 32-byte anchor and verified at load.

- [`PLAN.md`](PLAN.md) — the approved design (requirements R-1..R-10, decisions D-1..D-5)
- [`PROGRESS.md`](PROGRESS.md) — implementation state and gotchas
- [`OPTIMIZATION.md`](OPTIMIZATION.md) — on-chain cost subplans (O-1..O-7)

## Crates

- `prawna-roll` — a Rust port of Roadroller 2.1.0 (context-mixing JS
  compressor) with a versioned wire format and a parallel parameter search.
  ~1.9x faster than upstream JS at ratio parity on a 1.19 MB bundle.
- `prawna-roll-cli` — CLI and benchmark harness.
- `prawna-min` — aggressive JS minifier: property shrinking / `#private` /
  short names (pobf machinery as a minification variant), function-body dedup,
  hoisting passes, composed with SWC compress+mangle. 18.3% smaller than SWC
  minify alone on a 1.19 MB fixture.
- `prawna-min-cli` — CLI with per-pass opt-outs and a JSON decision report.

## Packages

- `@prawna/loader` — ESM-to-custom-loader layer: transforms a module graph into
  content-addressed chunks, then loads them in two phases (async prefetch, then
  synchronous link) through a pluggable provider — in-memory, HTTP, on-chain,
  or user-supplied. Chunks are verified against a manifest (sha384) and, in
  anchored mode, against an on-chain sha256 root. `loadFromBlobs` loads a
  payload stored in EIP-4844 blobs, verified against the gateway's blob
  anchor.
- `@prawna/publisher` — chunk publishing: piece splitting, anchored manifests,
  gas/`$` reporting, a store-agnostic transport (IPFS/Kubo included), and
  EIP-4844 blob payloads (`publishBlobPayload`, encode/decode helpers,
  Anvil/beacon blob sources). `publishDistToIpfs({ dir, api })` publishes an
  arbitrary static directory (a whole dist tree) byte-exactly — the right
  tool for a multi-page site or signed artifacts. `parseKuboAddOutput` parses
  Kubo's NDJSON add response.
- `@prawna/plugin-rolldown` / `@prawna/plugin-vite` — build integrations
  (modes: `dev`, `ipfs`, `onchain`; optional SRI/script-tag loading).
- **blob gate** (`@prawna/loader`'s `blobgate.js` + `contracts/src/BlobGate.sol`)
  — "is my frontend still on-chain?" as a transaction precondition. `liveness(app)`
  / `requireLive(app)` / `requireLivePayload(app, payload)` on-chain, and
  `checkBlobGate` / `assertBlobGate` / `gateTransactions` as a client-side
  preflight (`eth_call` only, no ethers at runtime). Refuses to submit when the
  app's blob anchor is stale (blobs need re-posting) or unanchored.
- `@prawna/repost` — keep EIP-4844 blob payloads alive past the ~18-day
  prune window. Standalone compartment (only `ethers`/`kzg-wasm`): reads any
  anchor contract's blob seam, plans liveness from block timestamps, and
  re-posts the identical blob bytes with `repostBlobs(root, indices)` —
  permissionless, since the contract forces `blobhash(k)` to equal the
  anchored hash. `readAnchor`, `blobLiveness` / `staleIndices`, `repostBlobs`,
  `repostOnce`, `watchReposts`, `beaconBlobSource` / `rpcBlobSource`, plus a
  `blob-repost` CLI.

## Contracts

`contracts/` (Foundry, solc 0.8.28, no external deps):

- `PrawnaGateway` — UUPS logic contract. Publishes chunks via CREATE2/SSTORE2
  pieces and stores a single `bytes32` anchor committing the whole payload;
  `fetch(bytes32)` (EIP-5219-style) serves chunks. Also carries a blob anchor
  (`setBlobAnchor` / `extendBlobAnchor` / `blobHashes` / `blobBlocks` /
  `blobLocations`) for payloads stored in EIP-4844 blobs, an in-EVM blob KZG
  verifier (`verifyBlob`, `BlobKzg.sol`), and a permissionless repost entry
  point (`repostBlobs`).
- `PrawnaProxy` — minimal hand-rolled ERC-1967 UUPS proxy.

## Requirements

- Rust (stable, edition 2024)
- Node.js ≥ 20, npm (workspaces)
- Foundry (`forge`) for the contracts
- Optional: `anvil` for the fork/browser end-to-end tests, Playwright for the
  browser tests

## Quick start

```sh
cargo build --release          # the Rust tools
npm install                    # the JS workspace

# compress stdin
./target/release/prawna-roll-cli -O2 - < app.js > packed.js
./target/release/prawna-min-cli - < app.js > min.js
```

## Tests

```sh
cargo test --workspace         # Rust: compressor + minifier behavior suites
npm test                       # loader suites (node:test)
forge test                     # contracts
npm run test:fork              # Anvil Base fork: publish, anchor, load
npm run test:browser           # Playwright: both CSP modes, EIP-1193 only
npm run test:scale             # full pipeline at scale (see below)
npm run test:blob              # EIP-4844 blob payloads: publish, anchor, load
```

`npm run test:scale` runs the whole pipeline over two fixtures: a vendored
snapshot of the Safe web client (1,837 modules / 3.3 MB of production
TypeScript) and a generated 1.5 MB app whose behavior is asserted end to end.

`npm run test:blob` publishes a graph as EIP-4844 blobs, records the blob
versioned hashes on a local Anvil gateway, loads the app back from the blobs
with anchor + sha384 verification, and rejects tampered blobs.

## Licensing

MIT — see [`LICENSE`](LICENSE) and [`NOTICE.md`](NOTICE.md) for attribution.

Exception: `packages/e2e/fixtures/safe-ts/` vendors the Safe web client under
GPL-3.0 as a scale test fixture. It is not part of any prawna distributable;
see [`packages/e2e/fixtures/safe-ts/NOTICE.md`](packages/e2e/fixtures/safe-ts/NOTICE.md).
- **prawna-blob (Rust)**: `crates/prawna-blob` — no_std+alloc port of the on-blob primitives
  (encode/decode blob payloads, PRAWNAB1 framing, manifest root, versioned hash,
  anchor liveness). Cross-language vectors pinned against the JS side.
