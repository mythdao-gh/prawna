# Optimization plan — shrinking the on-chain footprint

Date: 2026-12-01. Status: draft, following the Phase 4 finding that R-8 gas
targets MISS for full on-chain storage ($4.67 for the compressed 1.19 MB
fixture; $102 raw). This plan keeps as much on-chain as possible while
meeting $1 deploy / $0.20 update, per your direction: pursue Option 1
(gateway as pointer/anchor) plus a user-supplied-files variant, plus the
bootstrap/loader-size reductions.

Measured constants (this repo, 2026-12-01, Base fork block 65300630, base
fee 1.005 gwei, ETH/USD $1661.425):

- Contract-code deploy: **209 gas/byte** → **$0.000349/byte** → **$0.349/KB**.
- Loader runtime `packages/loader/src/runtime.js`: 4677 B raw, 1646 B
  prawna-min'd, 1919 B gzip, 2083 B Roadroller'd.
- Roadroller decoder overhead (fixed second line): ~620 B per output.
- Chunk wrapper overhead: ~120 B/chunk (register call + metadata).
- ABI `fetch(bytes32)` calldata: 36 B (4 selector + 32 arg).
- Anchor costs: 32 B root = $0.011; 128 B anchor+metadata = $0.045.

## Target cost model (what the bootstrap may spend)

Deploy $1 at $0.349/KB ⇒ **~2.9 KB** of on-chain code for deploy. Update
$0.20 ⇒ **~0.57 KB**. So the on-chain budget is: one bootstrap of ≤2.9 KB
(deploy) and per-update only a new anchor (32–128 B, well under $0.20).
Everything else must be served from content-addressed storage anchored by
that root.

---

## O-1 Gateway as anchor + bootstrap on-chain, payload content-addressed (IPFS)

- **Approach**: the gateway keeps a tiny on-chain footprint: a bootstrap
  chunk (loader + verifier, ≤2.9 KB) and an updatable anchor
  `bytes32 contentRoot` (keccak of the ordered chunk-id list). `publish`
  becomes `setAnchor(root)` — owner-gated, ~46k gas ($0.08) — plus, only on
  first deploy, the bootstrap. The full chunk set is published off-chain to
  IPFS (content identifiers are already content hashes, so IPFS CIDs and
  our ids coincide up to encoding). The bootstrap fetches chunks from IPFS,
  verifies each against its id, and the whole set against the root.
- **Impact**: deploy $1 → **~$0.35–0.70** (bootstrap only, 1–2 KB);
  update $0.20 → **~$0.05** (anchor update only). This is the change that
  meets R-8.
- **On-chain kept**: bootstrap, anchor, owner, upgrade logic, EIP-5219 for
  the bootstrap. The app is *anchored* on-chain, served from IPFS.
- **Cost**: an IPFS pinning/distribution story (see O-5).

## O-2 User-supplied chunks, hash-committed, optionally CSP-pinned

- **Approach**: a variant where some chunks are not stored or served by us
  at all — the user supplies them at runtime (drag-and-drop, a prompt, a
  local file). Each is committed on-chain by hash in the anchor manifest;
  the loader fetches the chunk from the user, verifies the hash, and loads
  it. CSP-pinned: the bootstrap's CSP allows `unsafe-eval` only for the
  built-in chunks and requires SRI hashes for user-supplied ones.
- **Dynamic import support (required)**: the loader currently rejects
  `import()`. Add a runtime `__importUser(hash)` path that pauses
  evaluation, prompts ("please insert <filename>"), verifies the supplied
  bytes against the committed hash, then continues. This is the piece that
  makes user-supplied chunks loadable at runtime.
- **Impact**: arbitrary on-chain cost removed for those chunks — a user can
  carry a multi-MB chunk that costs $0 on-chain (only its 32 B hash in the
  anchor). The "please insert <filename>" flow is the UX hook.
- **On-chain kept**: hashes in the anchor manifest; nothing else for those
  chunks.
- **Cost**: loader complexity (async user prompt inside the synchronous
  link phase — needs a link-time suspend/resume, or the user chunks are
  prefetched before linking).

## O-3 Hand-rolled ABI encoding (drop ethers from the runtime path)

- **Approach**: the runtime's chain provider needs only `fetch(bytes32)`
  and one decode. ethers' `Interface`/`Contract` is a heavyweight
  dependency for 36 B of calldata. Codegen the two calldata constants at
  build time (4-byte selector `keccak("fetch(bytes32)")[0..4]`, computed
  once here: `0x` + first4) and hand-decode the returned `bytes` (skip
  offset/length words). The gateway ABI is shared from one place
  (codegen'd), so contract and runtime never drift.
- **Impact**: removes ethers from the *runtime* (publisher keeps it — it's
  off-chain). Runtime byte win is small in source (~0 B in the loader
  itself since ethers was only imported by publisher), but the **publisher
  bundle** drops and, more importantly, the on-chain bootstrap's ABI
  handling shrinks by not embedding an ABI decoder: est. **−300–500 B** of
  bootstrap code (≈ $0.10–0.17). Also removes a supply-chain dependency
  from the served path.
- **On-chain kept**: a 4-byte selector constant and ~20 lines of decode.

## O-4 Shared loader runtime across chunks (dedup the runtime)

- **Approach**: today each chunk is self-contained source, and if several
  chunks are loaded the runtime machinery would be embedded per chunk.
  Restructure: the runtime is loaded **once** (in the bootstrap), and every
  chunk is a bare register-call body with no embedded runtime. Chunks
  already work this way (the runtime is in `runtime.js`, chunks are just
  `__register(...)` bodies), so this is mostly about *guaranteeing* the
  bootstrap embeds the runtime exactly once and the chunk format never
  re-includes it.
- **Impact**: the wrapper overhead is ~120 B/chunk and *not* the runtime;
  the runtime (1646 B min'd) is paid once in the bootstrap. Net: keeps
  per-chunk marginal cost at ~120 B wrapper (compressible away to near-0
  after Roadroller/gzip across a chunk set, since wrappers are identical).
  Est. saving vs a naive per-chunk-runtime design: **1646 B × (N−1)** for
  N chunks — for the 122-chunk fixture, ~199 KB of avoided duplication
  (≈ $69 if those bytes were on-chain; they aren't, but this is what keeps
  the off-chain chunk set small too).
- **On-chain kept**: one runtime copy in the bootstrap.

## O-5 Distribution & pinning for off-chain chunks

- **Approach**: the IPFS/off-chain chunks need availability. Three tiers:
  1. **Build-time publish**: the publisher pins the chunk set to a pinning
     service (or local IPFS node) and records the root CID in the anchor.
  2. **Self-verifying**: chunk ids are content hashes, so any mirror serves
     the same bytes — the loader verifies, so untrusted mirrors are safe.
  3. **User-supplied fallback** (O-2): if IPFS is unreachable, the loader
     falls back to prompting for the chunk by filename.
- **Impact**: this is the availability story that makes O-1 acceptable; no
  on-chain cost. Estimated pinning cost: a pinning service for a few MB is
  free-to-cheap; self-hosting is an IPFS node.
- **Risk**: IPFS availability is the soft dependency; mitigated by O-2's
  user-supplied fallback and by the anchor committing hashes so any mirror
  is verifiable.

---

## Ordering (riskiest first, consistent with the main plan)

1. **O-1 anchor + bootstrap** — proves the $1/$0.20 targets are reachable
   and changes the gateway's publish API (an anchor instead of chunk
   writes). Do first; it re-scopes Phase 5's on-chain build.
2. **O-4 runtime sharing** — confirm the bootstrap embeds the runtime once;
   cheap, do alongside O-1.
3. **O-3 hand-rolled ABI** — shrinks the bootstrap toward the 2.9 KB budget;
   do when the bootstrap is measured against that budget.
4. **O-2 user-supplied chunks + dynamic import** — the largest loader change
   (async user fetch inside link); do after O-1 lands so the anchor manifest
   format is fixed.
5. **O-5 pinning** — operational; set up when O-1's IPFS path exists.

## Interaction with the deferred Phase 1 leads

The "Future work — Phase 1 optimization tuning" list in `PROGRESS.md`
(compression ratio leads: base-91 alphabet, >64 selectors, wire format v2)
directly shrinks the O-1 bootstrap and any on-chain chunk: every byte saved
there is $0.000349 off deploy. If the bootstrap overshoots 2.9 KB, those
ratio leads are the lever before cutting features.

## Changelog

- 2026-12-01: initial optimization subplan, following Phase 4's cost finding.
