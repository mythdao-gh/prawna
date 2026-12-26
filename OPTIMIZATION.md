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
- **LANDED 2026-12-04 (loader layer)**: `assemble` accepts `user: true`
  modules — transformed normally (served chunks can import them) but
  excluded from the served chunk set. The runtime's `load`/`loadAnchored`
  accept a `userResolver(id)` hook: when the served provider does not know
  a chunk, the resolver supplies it (the "please insert <filename>" hook);
  in anchored mode the supplied bytes are sha384-verified against the
  committed manifest hash before evaluation. UI/prompt integration is the
  app-side piece, pluggable per deployment.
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

## O-6 CREATE2 / publish-path gas reduction

- **Approach**: attack the 209 gas/byte piece cost. Leads: (a) pack the
  initcode tighter — the current 13-byte prefix per piece is already minimal,
  but the `pieces` mapping write (SSTORE, ~20k gas per new slot) is per piece;
  batch pieces or store a single rolling manifest slot per chunk instead.
  (b) Use `create` (not `create2`) where address predictability is not needed,
  since create2 pays an extra keccak256 over the initcode (6 gas/byte of
  initcode — for a 23.5KB piece that is ~140k gas, ~2.9% of the piece). (c)
  Store only the bootstrap on-chain and move pieces off-chain entirely (O-1)
  — the biggest lever, already the plan. (d) For the bootstrap, a single
  contract under the 24KB cap avoids per-piece overhead.
- **Impact**: (a) manifest-slot batching saves ~20k gas × (pieces−1) per chunk;
  for a 10-piece chunk that is ~180k gas (~$0.30). (b) create vs create2:
  ~$0.05/piece. These are second-order next to O-1's off-chain move, but they
  matter for the bootstrap and for small fully-on-chain dApps.
- **LANDED 2026-12-04**: `publishChunk` (batched salt path),
  `publishChunkAnchored`/`publishAnchoredPiece`/`fetchAnchored` (create +
  one address-array slot per chunk), `ChunkLib.deployPiecePlain`. Measured
  (forge): 4-piece 4KB chunk = 1,147,200 gas anchored vs 1,199,428 per-piece
  (~4.4% / ~$0.09 saved; saves scale with piece count). Note: a 9-piece
  chunk cannot go in ONE tx (~30M gas > block limit) — the publisher uses
  the incremental `publishAnchoredPiece` per piece (verified e2e on the
  fork with a 198KB/9-piece chunk).
- **Measured basis**: 209 gas/byte all-in for a 23.5KB piece (Phase 4);
  SSTORE new-slot ~20k gas is the per-piece fixed cost worth removing.

## O-7 EIP-4844 blob storage (self-reposting + validity proofs still distant)

**Status (2026-12-19): stage 1 LANDED — blob payloads with an on-chain blob
anchor.** The payload (canonical anchored manifest + every chunk source)
lives in EIP-4844 blobs; the gateway stores only a 32-byte `blobAnchor`
(sha256 of the canonical manifest bytes, same root convention as O-1) plus
the blob versioned hashes, read from `blobhash(i)` **inside the publishing
transaction** so the commitment binds to the actual blobs of that tx rather
than to publisher-supplied values. A payload that needs more blobs than one
tx can carry (6 on Ethereum mainnet) is appended with `extendBlobAnchor(root)`,
which re-checks the root and records the follow-up tx's blob hashes and block.

- **Contract surface** (`contracts/src/PrawnaGateway.sol`): `blobAnchor`,
  `setBlobAnchor(bytes32)`, `extendBlobAnchor(bytes32)`, `blobHashes()`,
  `blobCount()`, `blobBlocks()`; state appended after the pre-existing
  storage so deployed proxies stay upgrade-compatible. 10 Foundry tests.
- **Publisher** (`packages/publisher`): `encodeBlobs` / `decodeBlobs` (31 data
  bytes per 32-byte field element, top byte zero so every element is below
  the BLS12-381 scalar field modulus), `encodeBlobPayload` /
  `decodeBlobPayload` (magic `PRAWNAB1`, u32 manifest length, manifest, chunk
  sources in sorted-id order), `versionedHash(kzg, blob)` =
  `0x01 || sha256(commitment)[1:]`, `publishBlobPayload` (splits into
  `blobsPerTx` slices, sends `setBlobAnchor` then `extendBlobAnchor` type-3
  txs), `anvilBlobSource` (`anvil_getBlobByHash`, local/forks) and
  `beaconBlobSource` (mainnet beacon API: slot from block timestamp, sidecars
  indexed by commitment versioned hash).
- **Loader** (`packages/loader`): `loadFromBlobs(entryId, gateway, eth,
  blobSource)` — reads `blobAnchor()` / `blobHashes()` / `blobBlocks()` via
  hand-rolled `eth_call` (O-3, no ethers at runtime), fetches each blob by
  versioned hash, decodes the payload, verifies sha256(manifest) against the
  on-chain blob anchor and the manifest entry, then sha384-verifies each chunk
  before evaluation. Both a tampered chunk and a tampered manifest are
  rejected (proven e2e).
- **e2e proof**: `npm run test:blob` (packages/e2e/blob-test.mjs) — deploys
  the gateway on a local Anvil, publishes a graph as 1 blob, checks the
  gateway's anchor and blob hashes, loads the app back from blobs (`answer=42`),
  rejects a tampered chunk and a tampered manifest, then publishes a 7-blob
  payload across 2 txs (`setBlobAnchor` + `extendBlobAnchor`) and loads the
  60-module chain (v=1770). The beacon read path was verified against a real
  mainnet blob (block 26710134, slot 15950922, 131072-byte blob).

**Cost** (measured 2026-12-19): one blob = 131072 blob-gas; at the mainnet
`blobBaseFee` observed that day (8,444,785 wei) a blob costs ~$0.0018 at the
$1661.425 ETH snapshot — 126,976 usable bytes, i.e. ~$1.4e-8/byte, about
**24,000x cheaper per byte** than contract-code storage (209 gas/B at
1.005 gwei = ~$0.00035/byte). A 1 MB payload is ~8.3 blobs ≈ $0.015 vs
~$350 for code storage. Blobs are ephemeral (~18 days retention), so the
anchor is what persists; the blob bytes must be re-posted to stay available.

**Blob commitment verification — LANDED 2026-12-25, in-EVM (no zkVM).**
The deferred "verify the commitments" step is done directly in the EVM with
the EIP-4844 precompile surface + `mulmod`; no zkVM is needed and none is
used. `contracts/src/BlobKzg.sol` implements c-kzg's
`verify_blob_kzg_proof` in Solidity:

1. **Fiat–Shamir challenge** `z = uint256(sha256("FSBLOBVERIFY_V1_" ||
   be64(0) || be64(4096) || blob || commitment)) mod r` via the SHA-256
   precompile (0x02) — c-kzg's `compute_challenge`.
2. **Barycentric evaluation** `y = p(z)` over the 4096 roots of unity
   (`root_i = OMEGA^bitrev12(i)`), pure `mulmod` + one modular inversion via
   the modexp precompile (0x05) — c-kzg's
   `evaluate_polynomial_in_evaluation_form`.
3. **KZG opening** via the EIP-4844 point-evaluation precompile (0x0a) with
   `(versioned_hash, z, y, commitment, proof)`, which also enforces
   `versioned_hash == 0x01 || sha256(commitment)[1:]`.

Measured: `BlobKzg.verifyBlobKzgProof` = **~2.93M gas**; the gateway wrapper
`verifyBlob(blob, commitment, proof)` (also checks the versioned hash is in the
on-chain `blobHashes`) = **~3.47M gas** per blob — comfortably inside a mainnet
transaction and far cheaper than any zkVM proof. Precompile gas is capped
(200k) so an invalid proof cannot burn the whole transaction.

Gateway: `verifyBlob(bytes blob, bytes commitment, bytes proof) view returns
(bytes32 vh)` — reverts unless the proof is valid AND `vh` is one of the
committed blob versioned hashes; `isAnchoredBlob(bytes32)` exposes membership.
Loader: `loadFromBlobsVerified(entry, gateway, eth, blobSource)` verifies each
blob's KZG proof with one `eth_call` to `verifyBlob` (hand-rolled ABI, O-3) and
checks the returned versioned hash; the publisher emits `blobCommitments` /
`blobProofs` and `blobSidecarsFromPublish`, and the Anvil/beacon blob sources
expose `getBlobSidecar`.

**Also considered and rejected (2026-12-25)**: a zkVM proof (leanVM
hash-based / Ziren). Measured before dropping it: a single software BLS12-381
pairing in a Ziren guest is ~258M instructions (~35 s execute, prove minutes),
and Ziren's BLS12-381 field syscalls do not cover pairings (they provided the
measured fallback numbers); leanVM/zkDSL has no BLS12-381 field arithmetic
(GF(2^192) only) and leanVMSolidity wraps ≤ 2^18-slot inner programs.
Verifying in the EVM with the precompiles is ~3M gas and needs no prover at
all. A Steel (in-guest EVM) commitment over the same 0x0a check remains the
route if a ZK-wrapped version is ever wanted (steel-restole verified 0x0a
works inside a Steel guest).

**Self-reposting — LANDED 2026-12-25, separate package.** Blobs are pruned
after ~18 days, so a payload must be re-posted. The repost system is its own
package, `@prawna/repost` (packages/repost), so other repos can depend on it
without prawna — it only needs `ethers` + `kzg-wasm` and a duck-typed anchor
seam. Re-posting the identical bytes yields the identical versioned hash, so
the anchor and `blobHashes` never change; only the location does.

- `PrawnaGateway`: `_blobLocations` (parallel to `_blobHashes`, appended for
  proxy safety), `blobLocations()` / `blobLocationOf(i)` and a PERMISSIONLESS
  `repostBlobs(bytes32 root, uint256[] indices)` — requires `blobhash(k)` of
  the tx to equal `_blobHashes[indices[k]]`, so a caller can only register a
  block that genuinely carries the committed blob.
- `@prawna/repost`: `readAnchor`, `blobLiveness`/`staleIndices` (expiry from
  the location block's timestamp, stale at 2/3 of 4096 epochs ≈ 18.2 days),
  `repostBlobs` (type-3 tx with the same bytes + `repostBlobs` call),
  `repostOnce`, `watchReposts`, `beaconBlobSource`/`rpcBlobSource`, CLI.
- Loader reads `blobLocations()` (falling back to `blobBlocks()` on an older
  gateway) and passes `{ blocks, locations }` to the blob source so a beacon
  fetch targets the fresh copy.
- Proven e2e by `npm run test:repost` (repost from a non-owner account:
  anchor + hashes unchanged, location moves, post-repost load works, an
  unanchored blob reverts).

## Ordering (riskiest first, consistent with the main plan)

1. **O-1 anchor + bootstrap** — proves the $1/$0.20 targets are reachable
   and changes the gateway's publish API (an anchor instead of chunk
   writes). Do first; it re-scopes Phase 5's on-chain build.
2. **O-6 CREATE2/publish-path gas** — cheap wins for the bootstrap and small
   fully-on-chain dApps; do alongside O-1 (the gateway contract changes).
3. **O-4 runtime sharing** — confirm the bootstrap embeds the runtime once;
   cheap, partially done in Phase 5.
4. **O-3 hand-rolled ABI** — shrinks the bootstrap toward the 2.9 KB budget;
   partially done (fetch) in Phase 5; finish the rest.
5. **O-2 user-supplied chunks + dynamic import** — the largest loader change
   (async user fetch inside link); do after O-1 lands so the anchor manifest
   format is fixed.
6. **O-5 pinning** — operational; set up when O-1's IPFS path exists.
7. **O-7 self-reposting blobs** — LANDED 2026-12-25 (`@prawna/repost` +
   gateway `repostBlobs`); committed.

## Interaction with the deferred Phase 1 leads

The "Future work — Phase 1 optimization tuning" list in `PROGRESS.md`
(compression ratio leads: base-91 alphabet, >64 selectors, wire format v2)
directly shrinks the O-1 bootstrap and any on-chain chunk: every byte saved
there is $0.000349 off deploy. If the bootstrap overshoots 2.9 KB, those
ratio leads are the lever before cutting features.

## Changelog

- 2026-12-01: initial optimization subplan, following Phase 4's cost finding.
- 2026-12-02: added O-6 (CREATE2/publish-path gas) and O-7 (self-reposting
  blobs with risc0 groth16 / leanVM via Steel); renumbered ordering.
- 2026-12-04: O-1 and O-6 landed. Gateway: `anchor` state + `setAnchor`,
  `publishChunkAnchored`/`publishAnchoredPiece`/`fetchAnchored`, `publishChunk`.
  Publisher: `buildAnchoredManifest` (root = sha256 of canonical manifest
  bytes, chunk integrity sha384 inside the verified manifest) + `setAnchor`.
  Loader: `loadAnchored` verifies the payload root against the chain anchor
  and each chunk's sha384 before any evaluation. Fork e2e: anchor set =
  52,259 gas ($0.087); full anchored chunk set loads. O-6 measured: ~4.4%
  off a 4-piece chunk; 9-piece chunks must publish one piece per tx
  (block gas limit), proven e2e.
- 2026-12-25: O-7 blob commitment verification landed IN-EVM (no zkVM):
  `BlobKzg` verifies an EIP-4844 blob KZG proof using the sha256 precompile
  (challenge), `mulmod` barycentric evaluation, and the 0x0a point-evaluation
  precompile; gateway `verifyBlob` also checks the `blobHashes` anchor.
  ~3.47M gas per blob. `loadFromBlobsVerified` + publisher `blobCommitments` /
  `blobProofs` wired; blob-test extended. zkVM (Ziren/leanVM) approach
  measured and rejected (pairing cost).
- 2026-12-19: O-7 stage 1 landed — EIP-4844 blob payloads with on-chain
  `blobAnchor` + blobhash(i) versioned hashes (setBlobAnchor /
  extendBlobAnchor / blobHashes / blobBlocks), publisher encode/decode +
  publishBlobPayload + anvil/beacon blob sources, loader `loadFromBlobs`
  with anchor + sha384 verification, `npm run test:blob` e2e proof
  (single blob, 7-blob/2-tx, tamper rejection), beacon path verified
  against mainnet block 26710134. Commitment ZK-proof verification and
  self-reposting remain deferred.
- 2026-12-04: O-2 loader layer landed (user-supplied chunks via the
  `userResolver` hook with anchored sha384 verification); O-3 confirmed
  DONE (runtime chain provider is hand-rolled, ethers only off-chain); O-4
  confirmed DONE (runtime emitted once as shared loader-runtime.js);
  O-5 transport landed (`publishToStore` + Kubo uploader; pinning-service
  integration is deployment-side). Remaining O-series: O-7 (distant).
