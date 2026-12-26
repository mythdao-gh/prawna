# Prawna — implementation progress and gotchas

Living document. Append entries at the top of each section as work lands;
`PLAN.md` holds the approved design and is not edited for status.

Current phase: Phase 6 — It holds at scale (PROOF LANDED, gas targets miss as expected) — One command from app to chain (PROOF LANDED:
both CSP modes pass in headless Chromium; see below, pending your sign-off
before Phase 6).

## Cost basis (decision D-5)

- ETH/USD snapshot: **$1661.425** (Coinbase spot, 2026-12-01, project start of
  Phase 4). Frozen per decision D-5.
- Base base fee: priced at the Anvil fork's pinned block; pinned at the first
  fork test run (see Phase 4 proof).

## Phase status

| Phase | State | Proof |
|---|---|---|
| 1 Compression economics are real | proof landed | see below |
| 2 The minifier shrinks the graph | proof landed | see below |
| 3 The loader runs a graph off-chain | proof landed | see below |
| 4 The Gateway serves a chunk on a Base fork | proof landed, targets MISS | see below |
| 5 One command from app to chain | proof landed | see below |
| 6 It holds at scale | proof landed | see below |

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

## Phase 2 proof (2026-12-01)

`prawna-min` + `prawna-min-cli` landed: pobf's property machinery ported as
a minification waterfall (Retain → `#private` → bundle ShortIdent → global
short name), plus new passes: function-body dedup with forwarders, static
property-read hoisting, and inferred-pure call hoisting, composed with
`swc_ecma_minifier` (compress + top-level mangle). Behavioral identity is
verified by running fixtures under Node before/after (8 tests + the bundle
run below). Benchmark on the same 1.19 MB bundle as Phase 1:

| Variant | Size | vs input |
|---|---|---|
| input | 1191038 B | 100% |
| SWC minify alone | 655336 B | 55.0% |
| prawna-min full | 535333 B | 44.9% |

Delta over SWC minify alone: −18.3%. Acceptance: behavior identical ✓
(Node-run fixtures), byte reduction vs SWC minify alone ✓, per-pass opt-out
✓ (`--no properties,swc-minify,hoist-props,fn-dedup,pure-calls` and the
`Passes` config; `opt_out_per_pass` test).

Known gaps (future work): function dedup merges only *identical* bodies —
the bind-thunk variant for bodies differing only in literals/closed-over
values (PLAN.md R-2's "mostly-shared content") is not yet implemented and
is the biggest lever for repeated-module fixtures (the benchmark bundle
fires 0 merges because every module has a different constant). The real
win of dedup is smaller than raw bytes once Roadroller runs on top (the CM
compressor dedupes similar content itself); measure the composed pipeline
in Phase 6.

## Phase 3 proof (2026-12-01)

`packages/loader` landed: the ESM-to-custom-loader layer. `assemble()` walks
the module graph, transforms each module into a `__register` chunk, and
resolves star re-exports to explicit signatures (ambiguity = build error,
matching ESM). The runtime loads in two phases — async prefetch of every
reachable chunk through a pluggable provider, then synchronous instantiate
+ evaluate in dependency postorder. Default provider is in-memory; the
chain provider (EIP-1193) is a drop-in for Phase 4.

Acceptance status: Fixture app loads through a local Helper ✓ (5 node:test
tests + a 200-module generated graph with star re-exports and live
bindings); star re-exports resolve identically to native ESM ✓ (verified
including the last-wins ambiguity rule); a second Helper/Identifier plugs
in by config only ✓ (provider + identifier are both injectable; the
default identifier is a content hash so identical modules share a chunk).

Chunk identifiers are content-derived (fnv1a-64 of the transformed source),
which gives free dedup and self-verifying chunks — the on-chain publisher
(Phase 4) will use the same scheme with keccak256 for CREATE2 addressing.

Unsupported subset (documented, fenced for this phase): cyclic imports
(acyclic graphs only — the plan's hard part); dynamic `import()`; compound
assignment of an exported binding inside a larger expression. Each fails
loudly (build error), never silently mis-transformed.

## Phase 4 proof (2026-12-01)

`contracts/` (PrawnaGateway + PrawnaProxy + ChunkLib, hand-rolled UUPS, no
external deps) and `packages/publisher` (ethers v6 publish + gas report +
EIP-1193 chain provider) landed. 10 Foundry tests pass; the Anvil Base-fork
test (`pnpm test:fork`) deploys logic+proxy, publishes 122 chunks, and reads
the entry chunk back through the EIP-1193 chain provider.

Fork measurement (Base block 65300630, base fee 1.005 gwei, ETH/USD
snapshot $1661.425):

| Payload | on-chain bytes | deploy gas | deploy USD |
|---|---|---|---|
| raw loader chunks (230 KB) | 230472 | 61336503 | $102.42 |
| prawna-min + Roadroller (1.19 MB bundle) | 13392 | 2798928 | $4.67 |
| the same, gzip-as-code | 9479 | (est) | $3.31 |
| prawna-min alone, gzip-as-code | 28088 | (est) | $9.80 |

Measured piece deploy cost: **209 gas/byte** (~5M gas per 23.5KB piece).
Acceptance status: publish/serve byte-exact ✓, owner-gate + upgrade +
transfer ✓, gas model feeds R-8 ✓. But **R-8 targets MISS**: $1 deploy /
$0.20 update only hold for on-chain payloads under ~1.3 KB (deploy) and
~0.3 KB (update) as contract code.

## Open architecture question — gateway as pointer vs full store

Raised 2026-12-01, needs your decision before Phase 5. The plan's R-8
targets assume the full app lives on-chain as code, which is uneconomical
past a few KB. Options:

1. **Pointer architecture**: the gateway stores a minimal bootstrap chunk
   plus a content root (Merkle root or a rolling keccak of chunk ids) as
   the on-chain anchor; the payload lives on IPFS/a DA layer and the
   bootstrap fetches+verifies it. Deploy/update cost collapses to the
   anchor (~a few hundred bytes → cents). This is the only option that
   meets $1/$0.20 at single-digit-MB app sizes, and matches the plan's own
   IPFS mode.
2. **Keep full-on-chain, accept the cost curve**: targets only achievable
   for the bootstrap/loader and small apps; document the per-KB price and
   support mainnet/L2 selection later. Retains the pure "app IS on-chain"
   property at high cost.
3. **DA layer (EIP-4844 blobs)**: far cheaper per byte than code, but blobs
   are ephemeral (~18 days), so the app would not be permanently servable
   without a persistence layer on top — same shape as option 1.

Recommendation: option 1 (gateway = anchor + bootstrap, payload on IPFS),
keeping the code-chunk path for the bootstrap and small chunks. Awaiting
your call.

## Blob gate: the six-shape "no answer" family (2026-12-25)

Conflating "no answer" with "an answer of nothing" produced six distinct wire
shapes; each is now guarded with a test, and the family is recorded in
PLAN-blob-git §2:

1. missing selector — node reverts with `data: "0x"`;
2. codeless address on a value-returning read — node SUCCEEDS with `"0x"`;
3. short non-empty return — e.g. a 16-byte word (must not be read as a number);
4. unvalidated quantity — `eth_blockNumber` is a hex quantity, short by design;
5. `bytes`-decoder variant — `NaN` length from an empty return → empty string;
6. **void call** — a `requireLive`-shaped call returns `"0x"` on success,
   byte-identical to a codeless address, so it needs an explicit `eth_getCode`
   (prawna's preflight uses `liveness()`, a 3-tuple, and `preflightRequireLive`
   is the explicit void variant with the code check).

The first five are handled by `isMissingSelectorRevert` + `requireReturnData`
across `checkBlobGate`, `readGatePolicy`, `readAnchor`, `readBlobAnchor`,
`currentBlockNumber` and `chainProviderFromConfig.fetch`; the repost package
needed nothing (ethers `decodeFunctionResult` throws on `"0x"`).

## Blob gate: narrow the "missing selector" fallback (2026-12-25)

corelay's finding, mirrored: an unknown selector on Anvil returns a revert with
**empty** data (`"0x"`, no revert); treating *any* error as "the contract has
no such getter" silently skips a check on a dead RPC or a real revert. Every
fallback in prawna now applies the narrow rule via `isMissingSelectorRevert`
(only an empty-data revert qualifies): `checkBlobGate`'s diagnostics read,
`readAnchor`'s `blobLocations` fallback, `readBlobAnchor`'s pre-repost-gateway
fallback, and the repost package's `readAnchor`. Each site has a test that a
transport failure propagates instead of falling back, and the two "old gateway"
fakes now throw the real empty-data revert shape.

## Blob gate + Rust port (2026-12-25)

On-chain apps can now blob-gate their own transactions: refuse to operate when
the app's frontend is no longer reconstructible from chain-committed blobs.

- `contracts/src/BlobGate.sol`: `liveness(app) -> (live, oldestAge, blobCount)`,
  `requireLive(app)` (reverts unless live when `enforced[app]`),
  `requireLivePayload(app, payload)` (also `sha256(payload) == root`),
  `setEnforcement(app, on, maxAge)` (owner). Staleness = oldest
  `blobLocations[i]` older than `maxAge` (default `DEFAULT_MAX_AGE =
  4096*32/2` blocks, half the ~18 day retention). 22 Foundry tests.
  **Pluggable anchor source** (`AnchorKind`): `Direct` (the app IS a
  PrawnaGateway-shaped source) or `DataRegistryCommitment` (the app is a
  `mythdao/blobs` `DataRegistry` commitment id; the gate then uses the
  registry's `isAvailable` — which hard-stops at the FULL horizon — as its
  answer, no duplicated versioned-hash binding). `resolveAnchor` never reverts,
  so a reporting view can name the reason. **Two thresholds, one constant**:
  the registry hard-stops at the full window, the gate warns at `maxAge`
  (half). Confirmed with the blobvernance session, which now pins
  `BLOB_DA_HORIZON_BLOCKS == 4096*32` in all three `@mythdao/blobs` mirrors
  (they also fixed `isAvailable` returning `viaBlob = true` past the horizon).
  **ABI gotcha (caught by blobvernance against the real contract):** `recordOf`
  returns a STRUCT, whose ABI return begins with an offset word — declaring it
  as a flat 8-tuple shifts every field by one word and reads garbage. The
  earlier stand-in test passed because the fake matched the fake. `IDataRegistryLike`
  now declares the struct; pinning is done against the REAL contract via
  `contracts/test/vendor/blobregistry/` (their `DataRegistry` + `BlobLib` +
  `IDataCommitment`, verbatim) in `DataRegistryIntegration.t.sol` (9 tests),
  including a guard that a flat decode of the real record cannot produce it.
  **Semantic split pinned:** past the horizon with an `archiveURI` the registry
  still says `isAvailable` (retrievable) while the gate's `live` is false (the
  blob anchor is gone) — two questions, both documented.
- `packages/loader/src/blobgate.js`: `checkBlobGate` / `assertBlobGate` /
  `gateTransactions({ eth, gate, app, submit })` preflight via `eth_call`
  only (no ethers at runtime), `BlobGateError.code` = stale | unanchored |
  call-failed; exported from `@prawna/loader`. 6 node tests. e2e
  `npm run test:blobgate` (live -> roll past maxAge -> preflight + contract
  refuse; requireLivePayload rejects a wrong payload).
- `crates/prawna-blob` (Rust, no_std + alloc): the on-blob primitives ported
  from JS — `encode_blobs` / `decode_blobs` (31-byte packing),
  `encode_blob_payload` / `split_blob_payload` (`PRAWNAB1`),
  `manifest_root_hex`, `versioned_hash`, `anchor_liveness` (BlobGate
  semantics), `BLOB_DA_HORIZON_BLOCKS` / `DEFAULT_MAX_AGE_BLOCKS`. 7 tests,
  cross-language vectors pinned against the JS side (manifest root, versioned
  hash).
- `PLAN-blob-git.md`: Git hosting over the same system — packed repo blobs,
  refs on-chain, push = blob check + EIP-712 signature check, `git-remote-prawna`
  remote helper, Steel proof over ref state for public reads; plus the
  messaging + corelay gate-adapter notes.

## Publisher: dist-dir IPFS publish + Kubo NDJSON fix (2026-12-25)

- Fixed a latent bug: Kubo `/api/v0/add` returns NDJSON (`{Name, Hash, Size}`
  lines), not a bare CID, so `kuboUploader`'s `.trim()` was treating a JSON
  line as a CID. Added `parseKuboAddOutput` and made `kuboUploader` use it.
- Added `publishDistToIpfs({ dir, transport, api, gateway })` — publish an
  arbitrary static dist directory (e.g. `dist/floret`) to IPFS with NO
  rewriting, so byte-exact artifacts (signed extension zips) survive:
  `cli` transport runs `ipfs add -r -Q --cid-version=1`, `http` transport
  POSTs the whole tree in one multipart request. Returns `{ cid, url, files }`.
  Tested in packages/publisher/test (fetch stubbed; a 0x50 0x4b 0x00 0xff
  "zip" round-trips byte-identical).

## O-7: self-reposting blobs (2026-12-25)

Blobs are pruned after ~18 days (4096 epochs), so an anchored payload has to
be re-posted to stay servable. The **repost system is a separate package**
(`@prawna/repost`, packages/repost) so other repos can depend on it without
prawna: only `ethers` + `kzg-wasm`, duck-typed over any anchor contract with
the blob seam (`blobAnchor`, `blobHashes`, `blobLocations`, `repostBlobs`).

- **Contract** (`PrawnaGateway`): `_blobLocations` (parallel to
  `_blobHashes`, appended after `_blobBlocks` for proxy safety) records the
  block of each blob's most recent copy; `blobLocations()` / `blobLocationOf(i)`
  read it; `repostBlobs(root, indices)` is PERMISSIONLESS — it requires each
  `blobhash(k)` of the tx to equal `_blobHashes[indices[k]]`, so a caller can
  only register a block that genuinely carries the committed blob (bogus /
  partial posts revert). Publishing sets locations; `setBlobAnchor` resets
  them. `extendBlobAnchor` also records locations.
- **Package** (`@prawna/repost`): `readAnchor` (tolerates a pre-repost gateway
  via `blobBlocks()`), `blobLiveness` / `staleIndices` (expiry from the
  location block timestamp; stale at 2/3 of `BLOB_RETENTION_SECONDS`),
  `repostBlobs` / `repostOnce` / `watchReposts`, `beaconBlobSource` /
  `rpcBlobSource`, `ANCHOR_ABI`, `blob-repost` CLI.
- **Loader**: `readBlobAnchor` (exported) prefers `blobLocations()` and passes
  `{ blocks, locations }` to the blob source, so a beacon fetch uses the
  freshly re-posted block; both blob sources honor `ctx.locations` first.
- **Tests**: 8 new Foundry repost tests (PrawnaGatewayBlobTest now 18),
  `packages/repost` 4 node tests, a 9th loader test (locations + pre-repost
  fallback), and `test:repost` e2e (repost from a non-owner account: anchor +
  hashes unchanged, location moves, post-repost load, unanchored repost
  reverts, fresh repostOnce is a no-op).
- Gotcha: with `via_ir`, `block.number` is re-read across `vm.roll` cheatcode
  calls, so a captured `uint256 pubBlock = block.number` is clobbered in tests
  — pin literal block numbers instead.

## O-7: blob commitment verification, in-EVM (2026-12-25)

The deferred "verify the commitments" step is done **directly in the EVM**
(no zkVM, per the user's steer): `contracts/src/BlobKzg.sol` verifies an
EIP-4844 blob KZG proof with the SHA-256 precompile (Fiat–Shamir challenge),
`mulmod` (barycentric evaluation over 4096 roots of unity), and the 0x0a
point-evaluation precompile (the opening). The gateway exposes
`verifyBlob(blob, commitment, proof)` which also requires the versioned hash
to be in the committed `blobHashes`.

- Foundry: `BlobKzg.t.sol` (8 tests, real kzg-wasm vector + tamper matrix) +
  `PrawnaGatewayBlobKzgTest` (6 tests) — `BlobKzg.verifyBlobKzgProof` ~2.93M
  gas, `gateway.verifyBlob` ~3.47M gas per blob.
- Loader: `loadFromBlobsVerified` (eth_call to `verifyBlob`, hand-rolled ABI).
- Publisher: `publishBlobPayload` returns `blobCommitments`/`blobProofs`;
  `blobSidecarsFromPublish`; blob sources gained `getBlobSidecar`.
- e2e: `pnpm test:blob` now also runs the verified load, rejects a tampered
  proof in the EVM, and reports the verifyBlob gas.
- Investigation log (measured before dropping zkVM): Ziren software pairing
  ~258M instructions (~35 s execute); Ziren BLS12-381 syscalls cover field
  ops but not pairings; leanVM/zkDSL has no BLS12-381 field; a Steel guest
  can call 0x0a (steel-restole confirmed) if a ZK wrapper is ever wanted.

## O-7: EIP-4844 blob payloads (2026-12-19)

`npm run test:blob` (packages/e2e/blob-test.mjs) proves blob-based delivery
end to end on a local Anvil chain: the gateway stores a 32-byte `blobAnchor`
plus the blob versioned hashes read from `blobhash(i)` inside the publishing
tx; the loader (`loadFromBlobs`) fetches each blob by versioned hash, decodes
the payload (manifest + chunks), verifies sha256(manifest) against the chain
anchor, then sha384-verifies every chunk before evaluation.

- `packages/e2e/blob-test.mjs`: single-blob publish + load (`answer=42`,
  `shout("blob")="BLOB"`), tampered-chunk rejection (sha384), tampered-
  manifest rejection (anchor mismatch), 7-blob payload across 2 txs
  (`setBlobAnchor` + `extendBlobAnchor`, 60-module chain v=1770).
- Contract: `PrawnaGateway` gains `blobAnchor`, `setBlobAnchor`,
  `extendBlobAnchor`, `blobHashes`, `blobCount`, `blobBlocks` (state
  appended after existing storage for proxy upgrade compatibility); 10 new
  Foundry tests (28 total).
- Publisher: `encodeBlobs`/`decodeBlobs`, `encodeBlobPayload`/
  `decodeBlobPayload`, `versionedHash`, `publishBlobPayload`,
  `anvilBlobSource`, `beaconBlobSource` (beacon path verified against
  mainnet block 26710134, slot 15950922).
- Loader: `loadFromBlobs`, `decodeBlobPayloadBytes` + an 8th loader node
  test (blob anchor + sha384 + tamper rejections).
- Cost: ~$0.0018/blob at the observed mainnet blobBaseFee; 126,976 usable
  bytes per blob = ~24,000x cheaper per byte than contract-code storage.
- Deferred (per user instruction): commitment verification in a ZK proof,
  and self-reposting to survive blob expiry.

## Phase 6 proof (2026-12-13)

`pnpm test:scale` (packages/e2e/scale-test.mjs) — the whole pipeline at
scale on two fixtures, 1837 + 954 real modules:

- **Fixture A — Safe web client TS slice** (D-3, pinned commit
  27395349689750728182021b5fa7502f24aee7f0, GPL-3.0 — see
  fixtures/safe-ts/NOTICE.md): 1837 modules / 3.30 MB of vendored
  production TypeScript (type-stripped by oxc, aliases resolved,
  npm-external stubs). assemble -> 19 content-addressed chunks ->
  prawna-min (43.0%) -> full graph LOADS -> Roadroller -O0 sample
  (36 KB -> 29 KB, 80.0% at -O0 on real code).
- **Fixture B — generated 1.54 MB app** (954 modules, testless per
  PLAN.md): assemble (2.57 MB) -> prawna-min (71.7%) -> load with
  BEHAVIORAL ASSERTION (chained value verified) -> Roadroller -O0 on ALL
  chunks: 1.84 MB -> 0.99 MB (53.6%), 34.6s. On-chain deploy cost at
  measured 209 gas/B: ~$344 (targets MISS as expected — O-1 anchor mode
  is the recorded fix, proven in the fork e2e).

Phase 6 proof: pipeline holds at scale. R-8 targets miss at this size by
design of the test (full-on-chain storage); the anchor path meets them.

Three real pipeline bugs found and fixed at scale (see gotchas): loader
transform comment handling, `new <imported-binding>()` semantics, and
two Roadroller-port lexer gaps (private names, non-ASCII punctuation).
Also: prawna-min now reserves the register-call contract names from the
mangler, and the property waterfall never rewrites cross-chunk namespace
reads (`__import(id).Prop` chains).

## Phase 5 proof (2026-12-04)

`pnpm test:browser` (packages/e2e/browser-test.mjs): Playwright headless
Chromium, both R-9 modes pass on the demo app (renders "Demo … total: 14"):

- **eval-allowed + on-chain**: chunks published to a local-Anvil gateway;
  the page's ONLY chain channel is an injected EIP-1193 provider bridged to
  the test's Node connection (no RPC URLs in the page). CSP
  `script-src 'self' 'unsafe-inline' 'unsafe-eval'`. Roadroller-compressed
  chunk fetched via `eth_call`, decoded, rendered.
- **SRI + ipfs-style**: uncompressed chunks served over HTTP with sha384
  integrity (`loadFromScripts`); CSP `script-src 'self'` — no unsafe-eval,
  no unsafe-inline, config via external file. Plugin SRI mode emits
  integrity + deps in the manifest.

Acceptance status R-5: dev stock ✓, IPFS build loads ✓, on-chain build
emits manifest ✓, dev-mode DX untouched ✓. R-9: EIP-1193 only ✓, both CSP
modes ✓. Phase 5 COMPLETE.

Three real bugs found and fixed along the way (logged below): the
`prawna-min-cli -o` flag collision that silently produced empty bundles,
SWC's compress pass emitting invalid JS (sequence-initializer paren drop —
now verified post-emit with a mangle-only fallback), and DOM host-surface
properties needing retention (builtins list extended).

## Phase 5 progress (2026-12-02)

`packages/plugin-rolldown` and `packages/plugin-vite` landed. One Rolldown
plugin owns the pipeline (bundle → prawna-min → loader assemble → Roadroller
compress → manifest); the Vite plugin wraps it with dev/ipfs/onchain modes.
Dev mode is untouched (plugin is inert). On-chain/ipfs builds emit
`prawna-manifest.json`, per-chunk compressed files, a shared
`loader-runtime.js` (O-4: runtime emitted once, not per chunk), and an entry
bootstrap wired to the right provider.

Fixes learned (logged below): chunks are compressed body-only so the loader
reads register metadata without decoding; the loader runs a decoded body
returned as a string; hand-rolled `fetch(bytes32)` ABI (O-3) replaced ethers
on the runtime path. Verified: dev build stock, ipfs build emits and loads
the compressed chunk over HTTP, all loader/min/foundry tests green.

Remaining for full R-5/R-9: Playwright browser automation with EIP-1193-only
networking and the two CSP modes (eval-allowed and SRI-hashed).

## Optimization subplan (2026-12-01)

`OPTIMIZATION.md` breaks down the response to the Phase 4 cost finding into
five subplans with measured size/cost estimates: O-1 anchor+bootstrap
on-chain with payload on IPFS (the change that meets R-8: deploy ~$0.35–0.70,
update ~$0.05), O-2 user-supplied hash-committed chunks with a dynamic-import
"please insert <filename>" flow, O-3 hand-rolled ABI encoding (−300–500 B of
bootstrap), O-4 shared runtime across chunks (runtime embedded once, ~199 KB
avoided duplication on the 122-chunk fixture), and O-5 distribution/pinning.
Ordering and interaction with the Phase 1 ratio leads are in that file.

## Compression ratio findings (2026-12-02, working the Phase 1 leads)

Measured after the lead work below. The user's target was ~3 KB from ~20 KB
for minimal dApps. Results (Roadroller, this port, release build):

| Input | Raw | -O1 | -O2 | gzip(-O2) |
|---|---|---|---|---|
| realistic ~18KB dApp (router+store+30 components) | 18102 B | **1725 B** | 1681 B | 1332 B |
| 1.19 MB repeated-module bundle (min'd 535 KB) | 535333 B | 8938 B | 8494 B | 6566 B |

**The ~3 KB target is met for minimal dApps** — an 18 KB realistic app lands
at 1.7 KB, comfortably inside the ~2.9 KB deploy budget from OPTIMIZATION.md
(O-1). The full 1 MB app lands at 8.5 KB ($2.96 deploy) — over the $1 target
as a fully-on-chain bootstrap, which is exactly what O-1 (anchor + IPFS)
exists to solve.

Output anatomy at -O2 (8.5 KB): ~683 B fixed decoder + ~7.8 KB 6-bit-packed
data (~5.9 KB compressed payload). The fixed decoder is the floor for small
inputs; the 6-bit data alphabet (~75% efficiency) is the lever for large
ones.

Lead work done:
- **Context-array pooling** (thread-local, generation-marked) — implemented;
  removes the ~144 MB memset per optimizer evaluation.
- **Parallel annealing chains** — tried and REVERTED: ~40x wall time for ~6%
  smaller output on the fixture. Sequential annealing restored.
- Net: -O2 on the 535 KB bundle went 382 s → 128.8 s, same 8494 B output.

Leads not pursued (recorded in the future-work list below): base-91 output
alphabet (wire format v2, ~8% data-line saving, real decoder complexity);
adaptive ternary search; model monomorphization; exact DEFLATE scoring.

## Future work — Phase 1 optimization tuning

Leads recorded 2026-12-01 so they are not lost. None are started. Revisit
only if Phase 6 misses its gas targets due to byte count, or if compression
speed becomes the pipeline bottleneck; profile first, then pick from this
list in the order shown.

1. **Profile before tuning.** At -O1 the model core dominates; at -O2 the
   balance between model, ANS encode, and DEFLATE estimation is unmeasured.
   (2026-12-02: -O2 measured at 128.8 s for 535 KB; the model core and the
   ~50-120 evaluations dominate, pooling removed the alloc overhead. A
   flamegraph is still the right next step before more tuning.)
2. **Adaptive search.** Our -O2 is a fixed geometric/linear probe sweep;
   upstream's is an adaptive ternary narrowing (~300 evaluations). Port the
   narrowing as batched parallel rounds (evaluate 4 probe points per round
   with rayon, narrow, repeat) for better optima on non-unimodal surfaces.
3. **Model hot-loop specialization.** Upstream JIT-compiles a WASM runner per
   `contextItemShift`. The Rust equivalent: monomorphize the predict/update
   loop over (precision, count width) with const generics, SoA layout of
   predictions+counts, and unchecked indexing where the proof in
   `model.rs` already guarantees bounds.
4. **Context-array pooling.** DONE 2026-12-02 (thread-local,
   generation-marked; see the ratio findings above).
5. **Parallel annealing chains.** TRIED AND REVERTED 2026-12-02: ~40x wall
   time for ~6% smaller output. Not worth it. (Upstream's unused `taboo`
   diversification remains untried if a single chain's optima prove weak.)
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

- 2026-12-25 (O-7 in-EVM KZG): c-kzg's `ROOT_OF_UNITY` literal is in
  Montgomery form — convert it back (multiply by 2^-256 mod r) or use the
  plain-order-8192 root `0x485d5127...8967`; `OMEGA = root^2` is the 4096th
  root matching the blob's evaluation domain. The blob element i is the
  evaluation at `OMEGA^bitrev12(i)` (c-kzg's bit-reversed `brp_roots_of_unity`),
  not at `OMEGA^i`. EIP-4844 point-evaluation precompile input is 192 bytes
  (vh 32 | z 32 | y 32 | commitment 48 | proof 48) and burns all forwarded gas
  on an invalid proof — cap the gas. The challenge header is
  `"FSBLOBVERIFY_V1_" || be64(0) || be64(4096)` (32 bytes).
- 2026-12-19 (O-7): EIP-4844 test gotchas: ethers v6 caches
  `getTransactionCount` for 250ms, so sending successive txs (deploy then a
  blob tx) from a Wallet collides nonces — read the nonce once and increment
  manually (or construct the provider with `cacheTimeout: -1`). Anvil
  exposes blobs via `anvil_getBlobByHash` / `anvil_getBlobsByTransactionHash`
  (the blob Uint8Array is the 131072-byte blob). A blob's EVM identity is
  `blobhash(i)` (EIP-4844) = `0x01 || sha256(kzg_commitment)[1:]`; the EVM
  never reads blob content, so the payload is fetched off-chain by versioned
  hash and verified against the on-chain anchor.
- 2026-12-13 (Phase 6): the loader transform silently mis-parsed
  comment-preceded statements at scale — Safe's sources are full of
  JSDoc blocks, and topLevelStatements split on `;` INSIDE comments,
  producing chunks with raw `export` in function bodies (SyntaxError at
  minify). Fixed: comment-aware statement splitting + leading-comment
  stripping before statement-head checks.
- 2026-12-13 (Phase 6): `new <imported-binding>()` — replacing an
  imported binding with `__import(id).Prop` changes `new`'s binding:
  `new e(id).C()` constructs `e(id)` itself, NOT `e(id).C`. The
  transform now emits `new (__import(id).Prop)()`. Found via Safe's
  observability factory; JS precedence, not minifier behavior.
- 2026-12-13 (Phase 6): template literal `${...}` interpolations are
  CODE — masking the whole template as a string skipped import-binding
  rewrites inside them (Safe builds URLs via `${HELP_CENTER_URL}/...`).
- 2026-12-13 (Phase 6): per-chunk minify needs cross-chunk protocol
  discipline: the mangler must RESERVE `__import/__export/__reexportAll`
  (renaming the register-call params desyncs the chunk protocol), and the
  property waterfall must NEVER rewrite reads rooted at `__import(...)`
  (the exporter publishes under original names; renaming the importer's
  read desyncs the pair).
- 2026-12-13 (Phase 6): two Roadroller-port lexer gaps surfaced only on
  real code: class private names (`#init`, emitted by minified unused
  methods) were Invalid tokens, and a UTF-16 unit-cut landed inside a
  multi-byte char (`–` in a comment) panicking slice(). Both fixed;
  upstream js-tokens supports private identifiers.
- 2026-12-13 (Phase 6): dollar math — gas * feeGwei * 1e-9 * ETH_USD; an
  earlier expression divided by 1e18 as well, printing $0.00 for $344.
- 2026-12-04 (O-series): the loader's two eval forms are NOT the same —
  chunk SOURCE is compiled as `new Function("__register", "return (" + src + ")")`
  (a decoder expression), while a compressed body's DECODED OUTPUT is plain
  statements compiled as `new Function(imports..., src)` (no return
  wrapper). Routing both through one helper produces
  "Unexpected token ';'" — caught by the browser test, which is exactly
  what it is for. Kept as two functions (compileBody / runDecodedBody).
- 2026-12-04 (O-series): a 9-piece chunk cannot publish in ONE tx
  (~30M gas > block gas limit) — publishAnchoredPiece ships pieces
  incrementally, one tx each. Reverted "unexpected empty revert" on Anvil
  was this, not a contract bug.
- 2026-12-04 (Phase 5): CLI flag collision — the plugin passed `-o -` to
  BOTH CLIs, but `prawna-min-cli`'s `-o` is `--out-dir` (roll's is
  `--output-file`): the minified bundle was written into a directory
  literally named `-` and the plugin assembled an EMPTY chunk. "It loads
  with no errors" did NOT mean "it works" — an empty namespace loads fine.
  Check rendered output, not just load success.
- 2026-12-04 (Phase 5): SWC's compress pass can emit invalid JS — a
  sequence-expression var initializer is printed without parens
  (`let n=t={},e.a&&(t.a=e.a)`), which re-parses as a declaration of `e`.
  `sequences: 0` and `inline: 0` do NOT prevent it. prawna-min now verifies
  every emitted bundle re-parses and falls back to mangle-only (compress
  disabled) when it doesn't.
- 2026-12-04 (Phase 5): DOM host-surface properties (MutationObserver
  `.observe`, link `.integrity`/`.referrerPolicy`/`.crossOrigin`, `.relList`,
  `.supports`, …) must be retained or the waterfall renames them and the
  browser throws at runtime. Builtins list extended; apps with other host
  surfaces need per-app `--retain` (the Safe fixture will).
- 2026-12-04 (Phase 5): unhandled promise rejections do NOT surface as
  Playwright `pageerror` — the bootstrap catches and records errors on
  `globalThis.__prawnaError` for diagnosis.
- 2026-12-04 (Phase 5): leftover Anvil processes cause port conflicts that
  hang later runs — the browser test now uses a randomized port.
- 2026-12-02 (Phase 5): compressing a whole loader chunk hides its register
  metadata from `extractDeps` — compress the chunk BODY only and keep
  `deps`/`signature` readable, or the loader cannot walk the graph.
- 2026-12-02 (Phase 5): `execFileSync` with `input` pipes stdin but the child
  still needs `-` as the input path; `prawna-min-cli` treated `-` as a literal
  filename (only `prawna-roll-cli` handled stdin). Both now handle `-`.
- 2026-12-02 (Phase 5): Vite 8 passes Rolldown plugins via
  `build.rollupOptions.plugins`; entry chunk assets land in `dist/assets/` but
  emitted assets land in `dist/` — bootstrap imports must be `../`-relative.
- 2026-12-01 (Phase 4): a contract CONSTRUCTOR runs in the logic contract's
  context, so a proxied gateway has `owner` unset in proxy storage — proxies
  must be initialized via an `initialize()` delegatecall, never rely on the
  constructor. Caught by `test_upgradeViaProxy` reverting `NotOwner`.
- 2026-12-01 (Phase 4): UUPS `upgradeTo` must DELEGATECALL
  `authorizeUpgrade` (a `.call` makes msg.sender the proxy, so the owner
  check always fails). Caught by `test_upgradeViaProxy`.
- 2026-12-01 (Phase 4): contract-code storage costs 200 gas/byte on deploy
  (EIP-170 deposit) — measured 209 gas/byte all-in. This dominates every
  on-chain cost figure; see the open architecture question above.
- 2026-12-01 (Phase 4): `ethers.concat` takes an array; passing a spread of
  the loader's `assemble()` result (an object with `chunks`/`entry`/
  `signatures`) instead of `.chunks` silently produced a chunk id "chunks".
- 2026-12-01 (Phase 3): `__reexportAll` copying a descriptor captures the
  exporter's getter closure; if the exporter's `__export` redefines the
  property on reassignment, the copied getter goes stale (live bindings
  through star chains silently freeze). Fix: `__export` mutates a shared
  per-name cell, and the getter reads through it, so descriptor copies
  stay live. Covered by the two-hop star-chain test.
- 2026-12-01 (Phase 3): identifier rewriting must mask namespace member
  accesses (`ns.prop`) before rewriting named imports, or a named import
  sharing the property's name double-rewrites (`lib.PI` + `import { PI }`
  produced `__import(id).__import(id)["PI"]`). One combined pass with
  masking, never sequential whole-string passes.
- 2026-12-01 (Phase 3): assignment re-export for live bindings must skip
  the declaration statement itself (`let counter = 0` already exports at
  declaration; rewriting it produced `let (counter = 0)`).
- 2026-12-01 (Phase 3): bootstrap source must strip ESM `export` keywords
  before eval — a script context rejects module syntax.
- 2026-12-01 (Phase 2): `swc_ecma_minifier::optimize` mangles WRONG unless
  the input has been through `swc_ecma_transforms_base::resolver` with the
  same `Mark`s passed in `ExtraOptions` — without it, distinct bindings
  collapse (observed: duplicate arrow params `(n,n)`, a strict-mode syntax
  error). Run resolver immediately before optimize, per bundle.
- 2026-12-01 (Phase 2): pass order matters. SWC compress constant-inlines
  variables into computed member expressions (`cfg[key]` →
  `cfg["endpoint"]`); if the property waterfall runs first, the rename is
  silently un-done (and broken: object keys stay renamed). Order is
  SWC minify → hoisting passes → property waterfall.
- 2026-12-01 (Phase 2): hoisting passes must rewrite uses BEFORE injecting
  the const declarations, otherwise the replacer rewrites the inits into
  self-references (`const _p0 = _p0`). Hit twice (pure calls, static props).
- 2026-12-01 (Phase 2): TDZ — hoist consts must be inserted immediately
  after their base object's declaration, not at the bundle preamble, and
  top-level reads at or before the declaration are ineligible (reads inside
  function bodies are fine: any call that works in the original runs after
  the declaration).
- 2026-12-01 (Phase 2): fn_dedup's safety visitor must visit the function
  BODY, not the `Function` node — the visitor's own `visit_function`
  override (stop at nested scopes) swallows the root call and every
  function looks safe. Caught by the `no_this_capture_merge` test.
- 2026-12-01 (Phase 2): single-bundle jobs should NOT use the bundle-scoped
  hoist tier (pobf's Symbol equivalent): `obj[_s0_0]` is longer than `.a`
  plus the consts cost — measured +31 KB on the 1.19 MB bundle. Bundle
  scoping only matters with 2+ bundles; classify routes single-bundle jobs
  to direct short names.
- 2026-12-01 (Phase 2): external/host property names (DOM, fetch, FS APIs)
  must stay on the RetainSet (the ported builtins list covers common ones);
  apps with heavy host-surface usage need per-app retain lists or `$lit`.
- 2026-12-01 (Phase 2): let-chains require edition 2024; workspace moved
  from 2021 (pobf style).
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
- 2026-12-02: Compression lead work. Context-array pooling implemented
  (thread-local, generation-marked). Parallel annealing tried and reverted
  (40x time for 6% ratio). -O2 on the 535 KB bundle: 382 s → 128.8 s. Ratio
  findings recorded: ~3 KB target met for minimal dApps (18 KB → 1.7 KB).
- 2026-12-13: Phase 6 landed — scale proof on the Safe TS slice (1837
  modules, 3.3MB) + generated 1.54MB behavioral app; pipeline green
  end-to-end; R-8 miss at scale recorded as by-design (anchor mode is the
  fix). Loader transform hardened (comments, new-expressions, template
  interpolations), prawna-min cross-chunk protocol (mangler reserved
  names, import-rooted property reads never rewritten), prawna-roll lexer
  (private names, char-boundary-safe punctuator matching).
- 2026-12-04: O-series landed (O-1 anchor architecture, O-6 publish-path
  gas, O-2 userResolver loader layer, O-5 store transport; O-3/O-4
  confirmed done). R-8 unlock: anchor set = 52,259 gas ($0.087), updates
  anchor-only. Loader regression caught by browser test (two eval forms).
- 2026-12-04: Phase 5 browser automation landed: SRI loading path
  (loadFromScripts + manifest integrity/deps), EIP-1193 injection bridge,
  both CSP modes passing in Playwright. Fixed CLI `-o` collision, added
  minify-output parse verification with mangle-only fallback, extended
  builtins retain list for DOM host surface. Phase 5 COMPLETE.
- 2026-12-02: Phase 5 pipeline implemented (plugin-rolldown + plugin-vite,
  demo fixture, IPFS load verified). Hand-rolled chain ABI in the loader
  runtime (O-3 partial). Playwright/CSP automation remains.
- 2026-12-01: Phase 4 implemented. `contracts/` (PrawnaGateway with
  UUPS-upgradeable owner-gated publish/fetch/EIP-5219 request, PrawnaProxy
  minimal ERC-1967, ChunkLib SSTORE2-style code chunks, hand-rolled, no
  forge-std or OpenZeppelin per compartment rule) and `packages/publisher`
  (ethers v6). ETH/USD snapshot $1661.425 recorded (decision D-5). 10
  Foundry tests pass; Anvil Base-fork test publishes and reads back real
  loader chunks with a dollar gas report. R-8 targets MISS — see the open
  architecture question.
- 2026-12-01: Phase 3 implemented. `packages/loader` (pure ESM JS, no
  deps): `src/transform.js` (module analysis + register-call transform),
  `src/runtime.js` (two-phase loader + memory provider + bootstrap), and
  `src/index.js` (graph walk + signature resolution + content-addressed
  chunk assembly). 5 node:test tests + a 200-module generated graph pass.
- 2026-12-01: Phase 2 implemented. `prawna-min` library + CLI: pobf
  property machinery ported (collect/classify/rewrite/keys/builtins/parse,
  minification variant — deterministic short names, no random Symbols, no
  VM/WASM/lexicon obfuscation tiers), plus `fn_dedup` (identical top-level
  function bodies → one body + `apply` forwarders), `hoist_static_props`
  (TDZ-safe `K.prop` read hoisting), `hoist_pure_calls` (repeated pure
  builtin calls → bundle-top consts), composed with SWC compress+mangle.
  8 behavioral Node tests + 1 unit test pass; benchmark recorded above.
- 2026-12-01: Phase 1 implemented. Roadroller 2.1.0 ported to Rust
  (`prawna-roll` library + `prawna-roll-cli`): rANS coder, context-mixing
  model, js-tokens tokenizer, JS preparation/abbreviation, decoder emission
  (wire format v1 == upstream), DEFLATE size estimator, and a rayon-parallel
  parameter search with a seeded RNG. 15 unit tests pass; end-to-end round
  trip verified in Node on a 444 B app and a 1.19 MB bundle; benchmark
  recorded above. Wire format versioned via `do_pack::FORMAT_VERSION` (D-1).
