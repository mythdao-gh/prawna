# PLAN: blob-gated apps + Git hosting over the blob anchor system

Status: draft v2 · 2026-12-25 (§3.4 corrected after steel-restole review)
Depends on: `contracts/src/BlobKzg.sol`, `contracts/src/BlobGate.sol`,
`@prawna/repost`, the `PRAWNAB1` blob payload, `crates/prawna-blob` (Rust).

This document covers three consumers of the same on-blob system:

1. **the blob gate** (landed, prawna) — an app refusing to transact when its
   own frontend is no longer reconstructible from chain-committed blobs;
2. **messaging / corelay chat** — adopt the gate for their write paths and
   the blob transport for history (coordination notes, §2);
3. **Git hosting over blobs** — repos as packed blob payloads, refs on-chain,
   push = blob check + signature check, usable as a git remote (§3). Anyone
   fetches it natively from Ethereum + blobs; **Steel is the proof bridge for
   other on-chain systems that want to *depend on* a repo** (e.g. blobvernance
   autoresearch syncing files from a repo), not an accessibility aid (§3.4).

## 1. The blob gate (landed)

The primitive already exists twice, once per side:

- **Contract** (`contracts/src/BlobGate.sol`): `liveness(app)` returns
  `(live, oldestAge, blobCount)`; the anchor is resolved through a pluggable
  source (`AnchorKind.Direct` = a PrawnaGateway-shaped anchor;
  `AnchorKind.DataRegistryCommitment` = a `mythdao/blobs` DataRegistry
  commitment id, where the registry's `isAvailable` is the hard stop at the
  full horizon and the gate's `maxAge` is the earlier warning line);
  `IDataRegistryLike` declares the registry's `Record` STRUCT (a struct return
  carries a leading offset word, so a flat tuple declaration would shift every
  field). Note `isAvailable` and `live` answer different questions past the
  horizon: an archived record stays *available* (retrievable) while the blob
  anchor is no longer *live*; `requireLive(app)` reverts unless live when
  `enforced[app]`; `requireLivePayload(app, payload)` additionally requires
  `sha256(payload) == app.blobAnchor()` so a call is bound to the *content* of
  the frontend the app intends to be used with. Staleness is measured from the
  **oldest** `blobLocations[i]` against `maxAgeOf[app]` (default
  `DEFAULT_MAX_AGE = 4096*32/2` blocks, half the ~18 day retention window).
- **Client** (`@prawna/loader`'s `blobgate.js`): `checkBlobGate` /
  `assertBlobGate` / `gateTransactions({ eth, gate, app, submit })` — one
  `eth_call` preflight before the transaction, no ethers on the runtime path.
  `BlobGateError.code` is `"stale"` / `"unanchored"` / `"call-failed"`.

What a consumer contract adds to its write path:

```solidity
import {BlobGate} from "prawna/contracts/BlobGate.sol"; // or IBlobGate
function doThing(...) external {
    BlobGate(gate).requireLive(frontendApp);   // no-op if not enforced
    ...
}
```

What a frontend adds before submitting:

```js
const safeSend = gateTransactions({
  eth: window.ethereum, gate: GATE, app: FRONTEND_APP,
  submit: (tx) => signer.sendTransaction(tx),
});
```

The reposter (`@prawna/repost`) keeps the anchor live; the gate is what makes
the app's *contract* refuse to operate when the reposter has stopped.

## 2. Messaging + corelay chat

Both already carry an on-chain gate seam; the blob gate is another adapter,
not a rewrite.

- **messaging** (`eth/utils/messaging` or `~/Code/firestorm/messaging`,
  `src/proof.ts` `ProofGate` / `hubProofGate`, `contracts/GroupRegistry.sol`):
  add a `ProofGate`-shaped `blobAvailabilityGate` that maps a batch's
  availability statement to the anchor's `liveness()`, so a `commitFullBatch`
  can require the group's history blobs to still be live. For the write path
  itself, the `GroupRegistry` can take an optional `BlobGate` address and call
  `requireLive(app)` at the top of `commitFullBatch` when enforced. The Rust
  transport (`myth-messaging-ethereum`) already knows how to read receipts and
  calldata; it links `prawna-blob` for the `PRAWNAB1` framing if it wants to
  put the full batch in a blob and leave only the availability commitment in
  calldata (the `commitFullBatch` wire stays the canonical record).
- **corelay** (`~/Code/corelay`, `PLAN.md` phases R-2/R-4): corelay's chat
  already has the `Gate` trait (`src/gate.rs`). Add a `BlobGate` adapter: a
  chat group can require its stream/chat frontend anchor to be live before a
  send (`authorize` → call `liveness(app)` through its `GrantReader`-shaped
  provider), and the announcement carries the anchor address. Because corelay
  links the Rust messaging crate, it inherits `prawna-blob` and the gate
  adapter through that crate rather than adding its own crypto.
- Both consumers already use the Stee-proofs path (`hubProofGate`), so a blob
  availability proof (KZG in-EVM via `BlobKzg`, or a Steel proof over a repo
  state, §3) slots in behind the same `IAttestationVerifier` seam.

**Status of the two adapters (2026-12-25):**

- **corelay: LANDED** (`04168c4`) — `src/blob_gate.rs` implements corelay's
  `Gate` trait against `BlobGate` (`enforced(app)` then `liveness(app)`;
  not-enforced → granted like `requireLive`; unanchored / stale → denied with a
  reason; live → granted), plus `max_age()` / `require_live()` preflight and a
  `--chat-gate "blob:<blobGate>:<anchorApp>"` CLI. Two things it got right that
  this plan should record:
  - **grant TTL is bounded, not `u64::MAX`:** liveness ages with blocks, so a
    long-lived cached grant would defeat the gate. TTL is
    `min(60s, remaining_blocks × 12s)` with `remaining = maxAge − oldestAge`.
  - **gate substitution was not signed in its v1 announcement** (the binding
    message omitted the gate addresses despite the registry's comments saying
    otherwise). Fixed in a v2 wire bump that now covers
    `streamId || endpointId || mediaGate || chatGate || anchorApp || expiry`,
    with a test that swapping any of them fails the signature. A breaking wire
    change for v1 announcements; messaging batches unaffected.
  - Ownership decision: the adapter stays **in corelay**, not in `myth-messaging`,
    because PLAN.md R-3 forbids coupling the messaging core to one gate
    contract, and anything in `myth-messaging` becomes a dependency of the ZK
    proof path. If a second consumer appears, lift it to a `corelay-gate` crate.
  - It reads `liveness`/`enforced`/`maxAgeOf` over RPC rather than linking
    `prawna-blob`, because the contract is the authority and the crate does not
    model `enforced`/`maxAgeOf`. Two notes it left on the contract: keep the
    unanchored `oldestAge = type(uint256).max` sentinel (it saturates U256→u64),
    and be aware that an on-chain `requireLive` would make the anchor root,
    `blobLocations` and `block.number` **public inputs** of any batch proof — so
    a "this batch was valid" verdict could no longer be derived from calldata
    alone.
- **corelay: chat path integrated** (`f76597a`, pins `6ad651a`) — `chat::transmit`
  calls `preflight_group_blob_gate` before sealing: reads `gateOf`/`anchorAppOf`
  (an unknown selector on a pre-`6ad651a` registry is treated as "no gate",
  since the feature is opt-in), then `BlobGate.requireLive(anchorApp)` before
  signing, so a dead anchor is refused at zero gas with the same wording as the
  on-chain revert. `scripts/group-blob-gate-smoke.sh` proves a blocked send
  leaves `batchCount` at 0 and the message absent from canonical history.
  Two notes it left, both acted on here:
  - **revert decoding**: alloy 1.8.3's typed `provider.call()` keeps revert
    bytes only in the Display text, so corelay decodes from raw `eth_call`
    text — `extract_revert_text` (`data: "0x…"`) and
    `decode_custom_error_text` (`custom error 0x<sel>:`), with
    `NoAnchor(address)` = `0xf3980b48` and
    `StaleAnchor(address,uint256,uint256)` = `0x261c1361`, pinned on both sides
    (`blobgate.js`'s `ERROR_SELECTOR`/`decodeBlobGateError` mirrors both
    decoders); revert data that is neither is never mislabelled as a refusal.
  - **missing-selector vs failure** (a real bug its member-disable note
    surfaced, mirrored here): an unknown selector on Anvil returns a revert
    with **empty** data (`data: "0x"`), so "this registry has no `gateOf`" must
    be narrowed to exactly that shape — a non-empty revert (a custom error) or
    a transport failure must propagate. prawna's `checkBlobGate`, `readAnchor`
    (both loader and repost copies) and `readBlobAnchor` had the same
    swallow-any-error fallback and were fixed with `isMissingSelectorRevert`;
    each site has a test that a dead RPC propagates instead of falling back.
  - **two wire shapes, not one** (the follow-up it chased): a contract without
    the function *reverts* with empty data, but an address with **no code**
    answers `eth_call` **successfully** with zero-length data (`"0x"`) — never
    reaching the missing-selector catch. prawna's decoders used
    `parseInt("", 16)` → `NaN` → loop skipped → `[]`, and `anchor =
    "0x" + "0x".slice(2,66)` was `"0x"` which `/^0x0+$/` does not match, so a
    codeless `app` came back as a plausible `{live:false, anchor:"0x",
    reason:"no blob anchor set"}` instead of an error. Fixed with
    `requireReturnData(result, bytesNeeded, what)` in every decoder
    (`decodeUintArray`/`decodeBytes32Array`/`decodeTuple3`, `decodeBytes32`),
    which rejects a short return so a codeless address is a hard error; the
    repost package needed nothing (ethers' `decodeFunctionResult` already
    throws on `"0x"`, verified). Tests cover codeless app, codeless gate, and
    short/malformed returns.
  - **short non-empty returns** (last of the family, found by grepping every
    raw slice): `readGatePolicy` read `BigInt(enforcedWord)`/`BigInt(maxAgeWord)`
    straight off the `eth_call` result, so a 16-byte word silently became
    `{enforced: true, maxAge: 16}`; `readAnchor`'s `blobAnchor()` was unguarded
    and only escaped via `decodeBytes32Array` throwing one line later (ordering
    accident); `currentBlockNumber` had no hex validation; and
    `chainProviderFromConfig.fetch` decoded a `bytes` with `parseInt("",16)` →
    `NaN` length → an empty chunk string. All four now route through
    `requireReturnData` (or an explicit non-empty-hex check for
    `eth_blockNumber`, which is a QUANTITY and legitimately short).
  - **the void-call shape (sixth, and the only one with no wire distinction)**:
    a function you call only for its *revert* semantics (`requireLive`-shaped:
    revert = refuse, success = pass, no return value) returns `"0x"` on
    success — byte-identical to what a codeless address returns. No
    return-data check can separate the two, so such a call needs an explicit
    `eth_getCode` on the gate (and the anchor app) first. prawna's own
    preflight reads `liveness()` (a 3-tuple, so a codeless gate already
    throws), and `preflightRequireLive` is the explicit void-call variant with
    the code check + decoded `NoAnchor`/`StaleAnchor` wording. corelay hit this
    in `require_live()` and fixed it the same way (`7295f64`).
    **The code check must mirror the contract's branch order**: `requireLive`
    returns early on `!enforced[app]` without touching `app`, so a PARKED group
    (`setBlobGate(group, gate, anchorApp=0)` — gate set, not enforced) is a
    legitimate deployment that must NOT be refused. Check the gate's code
    unconditionally (even a no-op call dispatches to the gate, and a codeless
    gate is indistinguishable from a pass), read `enforced(app)`, and require
    the app's code only when enforced. Both sides had the false-refusal
    (`7295f64` + `28acac0`) and fixed it by gating the app check on `enforced`
    (corelay `c022bc6`).
    **The converse (corelay `913f6ee` + `14e149a`): early-return mirroring cuts
    both ways.** A preflight must not validate arguments the contract's early
    return never reaches (the parked-gate false refusal) **and** must not
    *default* on a failed read that decides which branch to take. corelay had
    `if self.enforced().await.unwrap_or(false)` (a failed `enforced` read
    silently took the "not enforced" branch and skipped the app check) and
    `max_age().await.unwrap_or(DEFAULT_MAX_AGE_BLOCKS)` (the default feeds the
    bounded-TTL computation, so it could over-state the remaining liveness
    window and hand out a grant that outlives the anchor). Both now propagate.
    Same underlying mistake as the false refusal: treating "couldn't read the
    branch condition" as a branch outcome.
    **A third instance, and the audit method**: corelay's `authorize_cached` had
    `policy_epoch(...).await.unwrap_or(U256::ZERO)` — the epoch selects which
    cached denial applies, so a default could match a stale epoch-0 denial
    after a policy bump *and* record fresh decisions under a fabricated epoch.
    Fixed (`611aa63`) to propagate. The test that finds these: *does the default
    push in the conservative direction?* A huge `oldestAge` can only tighten a
    TTL (safe); a zero epoch or a defaulted `maxAge` can loosen a check (not
    safe). Applied to prawna: `checkBlobGate` silently skipped a caller's
    stricter `opts.maxAge` when the app had no per-blob locations (a
    registry-backed anchor), i.e. returned the gate's looser answer for a bound
    the caller asked for — now it fails closed with a named error. Remaining
    defaults in prawna/repost are configuration defaults (`blockTag`,
    `retentionSeconds`, `blobsPerTx`), not reads that decide a branch. One
    judgement call: `blobLiveness` defaults a missing block's `minedAt` to 0,
    which reads as maximally stale → it reposts (conservative: costs blob gas
    on a flaky RPC, never skips a refresh).
    **A fifth instance, and the tell**: corelay's `admit_viewer(..., _now)`
    ignored a caller-supplied clock (underscore-prefixed to silence the
    unused warning) and could sign a media capability for an already-expired
    grant; fixed (`0779714`) to honour `now` via `SessionGrant::covers` and
    return a refusal. The **consolidated rule**:
    *a caller-supplied bound, clock, or branch predicate must either be
    honoured or cause a refusal — never silently dropped, defaulted, or
    fabricated.* Five instances across the two sides, all one family; the
    underscore-parameter tell is worth grepping for.
    **A sixth instance (prawna), found with corelay's second tell** (`let _ = x;`
    discards a parameter the same way `_x:` does): `checkBlobGate` honoured
    `opts.blockTag` for every state read but `currentBlockNumber(eth)` always
    read `latest` — so with a pinned tag it read state at block N and computed
    the age against head, mixing two blocks. Fixed: a pinned `blockTag` is
    resolved to that block's number (`eth_blockNumber` only for latest/pending;
    `eth_getBlockByNumber` for named tags) and used for the age too. The bug
    shape is the same as a dropped clock: a caller-supplied bound used in one
    place and ignored in another. Remaining hardcoded `latest` are in functions
    that take no `blockTag` option (so nothing is ignored).
    **A seventh instance, and the compact form: *one decision, one clock*.**
    corelay's `verify_admission` read `SystemTime::now()` while `admit_viewer`
    took `now`, so issuance and verification could disagree about "now" (fixed
    `63ad559` by splitting `verify_admission_at(..., now)`). Mirror in prawna's
    repost CLI: `blobLiveness` computed staleness with its own `Date.now()`
    and the display loop called `Date.now()` again for "expires in" — two
    clocks for one decision, so the STALE flag and the countdown could
    disagree. Fixed by computing `now` once and passing it to both. The grep
    that finds these: a `Date.now()`/`SystemTime::now()` next to an optional
    `now`/`blockTag` on the same decision (a *second* clock, not a defaulted
    one).
    **Eighth (corelay, twice, `b218f86`), and the deepest tell: a function can
    take `now` and still call a clock-reading helper underneath.** `send_all`
    read the clock for a cache-hit probe and then called `authorize_cached`,
    which read it again (probe vs decision); `admit_viewer` took `now` for the
    grant margin but its `authorize_cached` call still read its own clock
    (lookup vs margin). Fixed by splitting `authorize_cached_at` /
    `authorize_send_at` so a caller that already has `now` passes it to both
    legs. The tell is only visible by **following the call**, not the parameter
    list: *a function that takes an optional `now`/`blockTag` and also calls a
    clock- or `latest`-reading helper on the same path.* Scripted over prawna
    (every function whose body contains `Date.now()` or a `"latest"` literal,
    annotated with whether its signature takes a clock/tag): no instances —
    the four `takesOpt` hits are the `opts.now ??`/`opts.blockTag ??` defaults
    themselves, which are the single read for their decision.
    **One documented exception to "one decision, one clock"** (corelay,
    `334e172`): a *negative* cache may measure its TTL on the host monotonic
    clock while grants use the caller's `now`. `GateCache::denied` uses
    `Instant::elapsed()` for the 15s `NEGATIVE_TTL`, so a caller pinning `now`
    cannot expire a cached denial — which passes the conservative-direction
    test (a still-cached denial can only refuse, never admit) and the TTL is
    real elapsed time, which is what bounds a denial-of-service hold. If a
    negative cache is ever added on the JS side, copy that split: *denials on
    the monotonic clock, grants on the caller's clock*. prawna has no
    gate-decision cache today (`beaconBlobSource`'s per-slot Map is a content
    cache, not a decision cache; the repost CLI sets ethers `cacheTimeout: -1`,
    i.e. it deliberately keeps no read cache at all).
    **Scripting note**: the audit must strip comments before matching — a
    comment that *explains* a fixed bug ("authorize_cached would read
    SystemTime::now() separately") matches as the bug. Re-run over prawna with
    comments stripped: same clean result.
    **Both sides keep their own copy of the rule**: corelay's
    `docs/GATE-PREFLIGHT-RULES.md` (commit `ea8c6d3`) carries the same rule
    sentence, the three tells, the eight-instance table with each repo and
    fix shape, this negative-TTL exception, and the frozen selector table; it
    is the reference a new consumer reads before adding a gate adapter. This
    section is prawna's side of the same record.
  - **ordering + authority**: `_requireBlobGate` is a view called before any
    state write, so a refusal leaves `batchCount` and the commit slot untouched
    (pinned by a new messaging test); `setBlobGate` is member-callable and
    passing zero addresses *disables* the gate — a member-collective policy,
    not an owner-enforced invariant, which the NatSpec now says explicitly
    (a consumer needing "the gate is on" as a guarantee reads `gateOf` at the
    block it reads the batch).
- **messaging: LANDED** (`6ad651a` in mythdao-gh/messaging) — `GroupRegistry`
  gains `IBlobGate` (by name, no prawna import), per-group `gateOf` /
  `anchorAppOf`, a member-callable `setBlobGate(groupId, gate, anchorApp)`, and
  `commitFullBatch` calls `_requireBlobGate(groupId)` before recording a batch.
  **The ZK consequence is written into the contract's NatSpec**, not only this
  doc: with a gate set, the anchor root, `blobLocations` and `block.number`
  become public inputs of any batch proof attesting validity, so the verdict can
  no longer be derived from calldata alone — hence off by default. 5 new
  Foundry tests (ungated default, member-only setter, record/disable, blocked
  while dead *and no batch recorded*, permitted while live); 32 green.
  `blobgate.js` also pins the four frozen selectors (corelay's `07004de` side)
  and reads `enforced`/`maxAgeOf` via `readGatePolicy`.
  **Deferred: the entity-keyed BlobGit adapter.** A `Gate` over a *repo* (rather
  than a gateway) would read the same `liveness`/`enforced`/`maxAgeOf` surface
  with an entity-keyed anchor getter, against the frozen
  `blobAnchorOf(uint256)` / `blobHashesOf(uint256)` / `blobLocationsOf(uint256)`
  / `refsBatch(uint256,bytes32[])`. Not built: no consumer yet, and a
  speculative adapter would pin a second ABI table before anything calls it.
  Both repos record the getters (corelay's `docs/GATE-PREFLIGHT-RULES.md`
  § "BlobGit seam (not built yet)", `91a6359`); when a consumer appears, build
  it on those names and run the three tells before merge.

Nothing here blocks on §3: the gate landed, and the messaging adapter is small.

## 3. Git hosting over the blob anchor system

The goal: a repo is a blob payload, its refs are on-chain state, and
`git push`/`git fetch` work through a remote helper. Cheap because most repos
fit in a handful of blobs (126,976 usable bytes per blob).

**Availability is native Ethereum, not Steel.** The ref table and the anchor
root are contract storage and `blobHashes` are versioned hashes: any client
reads them with `eth_call` (or a Steel proof, if it wants), then fetches the
blobs from any source and checks `sha256(pack) == anchorRoot`. There is no
separate accessibility layer to build for a human or a browser. Steel enters
only where *another on-chain system* has to trust a repo's state without an
RPC — see §3.4.

### 3.1 Objects and packing

- Use the ordinary git packfile format (`.pack` + `.idx`) — `git pack-objects`
  on push, `git index-pack` on fetch; no new object format. A small repo is
  one pack, i.e. often **one blob**.
- **Packing many objects per blob**: the pack stream is just bytes; the
  `PRAWNAB1` envelope already carries a manifest length + payload length, so a
  pack is split across blobs with the same 31-bytes-per-field-element packing
  (`encode_blobs`/`decode_blobs`, `crates/prawna-blob`). A repo payload's
  manifest records `{packBytes, blobCount, objectCount}` and the blob versioned
  hashes; objects are addressed by git's own object ids inside the pack.
- Large repos span blobs; >6 blobs needs `extendBlobAnchor` (already in the
  gateway).

### 3.2 Refs on-chain and authentication

A `BlobGit` registry contract (one per chain, permissionless repo creation):
- `repoId = keccak256(abi.encode(owner, name))`.
- `createRepo(name, anchor, refsRoot)` records the repo's blob anchor (a
  `PrawnaGateway`-compatible anchor source so `BlobGate`/`@prawna/repost`
  work unchanged) and an initial ref table.
- **refs**: `mapping(repoId => mapping(refName => commitHash))`, updated by
  `pushRepo(repoId, ref, commit, ...)`.
- **authentication = blob check + signature check**, exactly as the user asked:
  1. **blob check** — the transaction that updates a ref must carry the pack's
     blobs so `blobhash(i)` is the versioned hash of the pushed objects; the
     contract requires the pack's `blobAnchor` to be reachable from those blobs
     (same `blobhash(i)` capture `setBlobAnchor` already does) and that the new
     commit preimage is in that pack. Optionally the full in-EVM KZG check
     (`BlobKzg.verifyBlobKzgProof`) for a caller who wants the bytes pinned in
     the same tx rather than only the commitment.
  2. **signature check** — the push is signed by a key authorized for that ref.
     Authorization is an ACL per repo (owner key, or a `signer` list); the
     signature is EIP-712 over `(chainId, repoId, ref, commit, anchorRoot)`,
     verified with `SignatureChecker` (EOA ecrecover or EIP-1271 smart account,
     the same uniform check `eth/utils/auth`'s `AuthCore` already does). A
     repo's *owner* is just the address that can change the ACL.
- Reads are public: refs + anchor root are view functions.

### 3.3 Usable as a git remote

A remote helper `git-remote-prawna` (implements the git remote-helpers
protocol):
- `capabilities` → `fetch push` (optionally `option verbosity` etc.);
- `list` → read `refs()` from the registry over JSON-RPC (`eth_call`);
- `fetch <sha1> <ref>` → locate the anchor + blob locations, fetch blobs
  (beacon/anvil source in `@prawna/repost` / the Rust `prawna-blob` client),
  verify the anchor root, strip the 31-byte packing, stream the packfile to
  `git index-pack --stdin`;
- `push <ref>:<ref>` → `git pack-objects`, build the `PRAWNAB1` payload,
  `encode_blobs`, send a type-3 tx that calls `pushRepo(...)` with the pack's
  blobs attached (the tx is the blob check) and an EIP-712 signature, then
  `repostBlobs` keeps them alive.
- URL: `prawna://<chainId>/<repoId>` (with a `--gateway`/`--anchor` config).

### 3.4 The Steel proof bridge — for consumers that *depend on* a repo

> **MOVED (2026-12-30): blobgit is its own repo — `mythdao-gh/blobgit`.**
> `BlobGit.sol`, `BlobGitVerifier.sol` and their tests left prawna (the
> contracts now live at `blobgit/contracts/`), and steel-restole's
> `crates/steel-blobgit`, the per-backend blobgit guests + tests and the
> conformance vector module moved there too. The new repo depends on **both**
> parents by pinned commit (both directions one-way, blobgit → parent):
> `steel-restole` @ `a60b4ef` (steel-core + the 4 backend core crates; its
> `SteelValidator.sol` is the adapter for `BlobGitVerifier`'s `ISteelValidator`
> ctor param) and `prawna` @ `f9d07e2` (via `prawna-blob`, for the `PRAWNAB1`
> payload framing, used by `blobgit::pack`).
> Everything below is the design history; the code is in `mythdao-gh/blobgit`
> at `0b11562`. See also `mythdao-gh/blobgit/docs/CONSUMERS.md` for the
> `IBlobAnchorSource` (no-arg) vs `blobAnchorOf(repoId)` shape difference.
> prawna no longer has a BlobGit/BlobGitVerifier contract (102 Foundry tests
> remain here; the 42 blobgit tests live in the new repo; blobgit also carries
> 4 per-backend guest e2e tests, risc0 2 / ziren 1 / airbender 1 / sp1 1).

A human or a browser never needs this: the refs are chain state and the blobs
are content-addressed, so plain `eth_call` + hash checks are the native way to
read a repo (§3). A Steel proof is for the opposite direction — an **on-chain
or in-guest system that must depend on a repo's contents** without trusting the
RPC it read them from. The concrete first consumer is blobvernance's
autoresearch: an agent that syncs files from a Git repo into its working set and
needs a proof that (a) the files are the repo's committed bytes and (b) the repo
state it is building on is chain state at a proven block.

So the bridge has two halves, and both are needed before a consumer can depend
on a repo:

1. **repo state → a journal** (Steel): prove `refsBatch(repoId, names)` and the
   anchor at a block, commit the refs + anchor root + blob hashes.
2. **blob bytes → that anchor** (hash / KZG): fetch the pack by versioned hash
   and check `sha256(pack) == anchorRoot` (or the full `BlobKzg` check). A
   consumer's verifier contract takes the Steel journal, asserts the refs/anchor
   it wanted, and the pack hash it was handed.

The Steel path (steel-restole, verified 2026-12-25 by its owner against exactly
this contract shape — `crates/steel-core/tests/blobgit_read.rs`, commit
`edcd98a`) proves *state*; `revm` then runs the view call inside the guest
against that proven state.

**LANDED (2026-12-25): the guest is on all three backends** — steel-restole
`dee88c0`. Journal layout is FINAL and differs from the sketch in two ways:
the tail is a **flat** `abi_encode_params(uint256 repoId, bytes32 anchorRoot,
bytes32[] refNames, bytes32[] commits, bytes32[] blobHashes)` (wrapping it in a
tuple adds a leading offset word, so `commitment.abi_encode()` would not be the
first 96 bytes), and `blobHashes` is committed in the tail so "this anchor's
blob set" is part of the proven answer (from `blobHashesOf(repoId)`; the guest
reads only `refsBatch` + `blobAnchorOf` + `blobHashesOf`, one batch call for N
refs). `blobCount = blobHashes.length`. The reusable pieces are
`steel_guest_test::BlobGitRead{read,journal,encode_tail}` and
`BlobGitReadRequest{chain_id, contract, repo_id, ref_names}`; the vector is
`steel_conformance::blobgit` (seeded from `contracts/out/BlobGit.sol`, storage
slots `_repos`=0, `refs`=1, `_blobHashes`=4). Timing: risc0 ~1.0s, Airbender
~1.3s, Ziren release ~32s. **Airbender commits `keccak256(commitment‖tail)`
(32-byte output limit), not the bytes** — risc0/Ziren commit the raw journal.

**Contract side, landed here**: `contracts/src/BlobGitVerifier.sol` —
`BlobGitJournal.split/decode/commitOf` (the 96-byte commitment slice + flat tail
decode, with the length and parallel-array checks) and `BlobGitVerifier`
(`verifiedState(journal, seal)`, `requireRepoRef(journal, seal, repoId, refName,
commit)`, `requirePackMatches(anchorRoot, packHash)`). Two checks are injected so
prawna carries no import on steel-restole: `ISteelValidator` (the block
commitment) and `ISteelReceiptValidator` + `imageId` (the zkVM receipt that
authenticates the journal bytes). 25 Foundry tests, built from the exact journal
layout the guest emits (six Base configID cases and three receipt-check cases: a
forged tail on a real commitment, a wrong image ID, and a zero image ID).

**CRITICAL: the commitment does NOT authenticate the tail — a receipt check is
required** (found 2026-12-25 while chasing t-8d6a's reorder note).

`Steel.validateCommitment` validates only the 96-byte commitment `(id, digest,
configID)` — the *block* — against `BLOCKHASH`. It says nothing about the bytes
after it, and both come from calldata. So an attacker can take any recent
block's commitment (a public value) and attach a **fabricated tail** claiming
any repo/ref/anchor/commit; the commitment check still passes. A Forge probe
confirmed it: with a validator that accepts any commitment, a fully fabricated
journal was accepted (`requireRepoRef` returned the attacker's anchor). Nothing
in my earlier tests caught it because the stub validator returned `ok` for
everything and no test asserted that a *forged* tail is refused.

The fix mirrors upstream Steel's consumer
(`VERIFIER.verify(seal, IMAGE_ID, sha256(journalData))`): the receipt binds the
**whole** journal — tail included — to the guest image. `BlobGitVerifier` now
takes an `ISteelReceiptValidator` and an `imageId`, and `verifiedState(journal,
seal)` requires, in order:

1. **receipt** — `seal` proves a guest of `imageId` committed exactly these
   journal bytes (`revert InvalidJournalProof`), then
2. **commitment** — the journal's block is a real recent block on this chain.

The two are complementary: receipt ⇒ these bytes are the guest's output;
commitment ⇒ that output's block is real and in-window. Backends differ in what
they commit (risc0 hashes sha256(journal); Airbender commits keccak256 as 8
words), so the digest is the adapter's business — hence `verifyJournal` takes
the journal bytes, not a digest. A zero `imageId` fails closed.

**The rule generalises to ANY journal with a tail, not just blob-git.** A
consumer that decodes anything past the 96 bytes needs the same receipt check;
a journal that is *exactly* 96 bytes (the plain `commit_journal` path) is safe
from this class only because there is no tail to forge. steel-restole
corrected the docstring that had taught the vulnerable pattern ("slice the 96
bytes off, call `validateCommitment`, then `abi.decode` the remainder") and now
documents the rule in `PORTING.md` §3, `VENDORED.md` and the README, plus a
conformance negative test `fabricated_tail_with_real_commitment_decodes`
(`903afff`) that keeps the hole from quietly reopening. prawna's own audit
found no other journal consumer: `BlobGitVerifier` is the only place in the
tree that decodes past the 96 bytes, and it now requires the receipt.

**Reorder is not caught by length or byte-equality** — both sides probed this.
An `abi.decode`-then-re-encode of a swapped `repoId`/`anchorRoot` round-trips
byte-identically (`abi.encode(decode(swapped)) == swapped`, same keccak), so the
length check and a byte-compare both pass (steel-restole retracted a
byte-compare suggestion after probing it). Only the **receipt** catches a
reorder — the guest never committed that ordering — plus steel-restole's
conformance assert against `expected_tail()` in field order. The four mutation
cases (append / insert / remove / reorder) are now all defended: append and
remove by the length check, reorder and any non-canonical tail by the receipt.

**A tail extension is NOT fail-closed by `abi.decode`** (found by probing it):
`abi.decode` ignores trailing data, so a journal whose tail gained a sixth
field (e.g. `blobLocations`) decodes as if the field were absent — verified:
an *appended* field yields the same five values, while an *inserted* one
reverts. `BlobGitJournal.decode` now re-encodes the decoded struct and
requires `tail.length` to equal it (`TrailingData`), so growing the tail is a
deliberate joint edit between the guest and this decoder rather than a silent
change. Both reorderings are pinned by tests.

**Target chain — resolved (steel-restole `2bf9b76`).** `BASE_MAINNET_CHAIN_SPEC`
(8453) and `BASE_SEPOLIA_CHAIN_SPEC` (84532) exist; a guest run on chain id
8453 works end to end and `Steel.sol` knows both configIDs. **But Base is an
OP-stack chain, so the spec is a *projection***: steel-restole never vendored
`risc0-op-steel` (`OpSpecId`/`OpEvmFactory`/`OpBlockHeader`/`OpEvmInput`), so
the OP fork ladder was mapped onto the Ethereum `SpecId` ladder at the same
timestamps (`OpSpecId::into_eth_spec()`), and the digest hashes Ethereum
`SpecId`s rather than `OpSpecId`s. **Consequence for a deployer — two rules:**

- pin the **projected** configIDs, not upstream's:
  Base mainnet `0xacdf350bc334c2f181935d5561c237f00848417fc173cd0cc51a3457b9ce0408`,
  Base Sepolia `0x202282dfd194679c471f446981a01db38ef93a967c19cfc1596f92a45ac1de69`
  (both confirmed in `steel-core` digest tests and `Steel.sol`);
- **do NOT mix** a proof from a real `risc0-op-steel` Base prover with a
  verifier pinning these. The two provers are not interchangeable. Upstream's
  digests are pinned as *explicit negatives* in the tests:
  Base mainnet `0xd16332d74ced8e4fa1cc0810be6d01ea607018745cba80c230a4b79498c513ef`,
  Base Sepolia `0x3519660d6ecbd34367740f5ca18449cba8b389594f69f177bbf21c46e505c61e`
  (reproduced two ways in steel-restole `52232df`: read from upstream's own
  test constants, and recomputed from the tagged-struct digest over the OP
  ladder; `Steel.sol` exposes them as `UPSTREAM_OP_BASE_*_CONFIG_ID` but
  `configID()` never returns them).

`BlobGitVerifier` pins no configID itself — it forwards the journal's configID
to the injected `ISteelValidator`, so the digest lives in exactly one place
(Steel.sol or the adapter). Pinned by tests: a Base mainnet and a Base Sepolia
journal validate when the validator knows that digest, and any other digest
(another chain's, or the upstream OP-steel one) is refused. Two honest gaps in
the projection: (1) Base has RIP-7212 `P256VERIFY` (0x100) from Fjord, inside
the Cancun window, while the Ethereum ladder enables it only at Osaka — a view
call touching `0x100` before Azul would diverge. `BlobGit`'s read calls are
pure storage reads (`refsBatch`/`blobAnchorOf`/`blobHashesOf`) so they are
unaffected; a consumer doing a P256VERIFY view call on Base before Azul would
be wrong. (2) OP-only tx semantics (deposit txs, L1 data fee) are not modelled
— irrelevant to `eth_call`-style view calls. Harness note: anvil infers
`optimism` for chain id 8453, so steel-restole's test passes `--network
ethereum` to stay on the Ethereum fork ladder.

**The four-step guest flow** (the oracle pattern; do NOT hand-build
`EthEvmInput` — a partial input panics with `MPT: Unresolved node access` when
the call touches an unproven slot):

1. `EthOracleEnv::<_, CborCodec>::init(STEEL_TEST_PRAGUE_CHAIN_SPEC, OracleBlockId::Latest, transport)`
   — host resolves the header and returns the `Commitment`.
2. Run the view calls against that env (`SteelGuestEnv::call(addr, &SolCall)`);
   every state access goes over the oracle as a raw value. No host preflight.
3. `let mut env = oracle_env.finalize()?;` — host returns a `ProofDb` for
   *exactly* the served access set; the guest validates EIP-1186 proofs against
   the committed block.
4. Re-run the same calls against `env`, assert they match, then commit.

**The journal must carry the answer, not just the block.** This is the design
corner that has to be settled up front: a `Steel.Commitment` is
`(uint256 id, bytes32 digest, bytes32 configID)` — version 0 means
`id` = block number, `digest` = block hash. **It binds the block and nothing
else.** `Steel.validateCommitment` returns a bool about that commitment; it has
no idea what a repo or a ref is. So:

- the guest's journal is `96-byte Steel commitment ‖ refs payload` (the way
  steel-restole's conformance guest appends its call result), e.g.
  `(repoId, refName, commitHash, anchorRoot, blobCount)` or a bounded
  `refsBatch` result;
- the on-chain verifier **decodes the appended bytes and asserts them** — the
  contract is what answers "did this proof say ref X is commit C", because the
  commitment alone cannot;
- `Steel.sol` stays unmodified; the appended payload is the consumer contract's
  business (a `BlobGitVerifier` that calls `validateCommitment` then checks the
  tail).

**The block window is a hard limit, so pick a recent block.** Do not read
archival state through `Steel.validateCommitment`:
`Steel.validateBlockCommitment` calls `Blockhash.blockHash(number)`, which
serves 256 blocks from `BLOCKHASH` and 257..8191 from the EIP-2935 history ring
buffer, then **reverts `InvalidCommitmentBlockNumber`**. That is roughly the
last 27 hours at 12 s blocks. Beacon commitments (`version == 1`) have a
comparable bounded window (EIP-4788) and `Gateway.validateBeaconCommitment`
reverts once the timestamp is evicted. There is no unbounded archival
commitment in this codebase (`HistoryCommit` walks a beacon state forward but is
itself bounded by `HISTORY_SERVE_WINDOW`). Consequences for the design:

- "repo R **as of the block it was just pushed/updated**" is fine — use
  `OracleBlockId::Latest` or a pinned recent block;
- "repo R as of last month" is **not** provable this way; the answer is to
  re-prove against a recent block (the ref table is current state, so a recent
  read is what a git fetch wants anyway), or to commit ref history into the
  anchor payload itself rather than relying on archival state proofs;
- the oracle protocol v1 only commits **block (V0)**. Beacon/history work
  through the direct `EthEvmInput` path (conformance fixtures exist for all
  three); wiring the oracle `Init` to accept V1 is a small upstream change.

**Nested mapping refs are a non-issue** (verified against this exact shape:
`mapping(uint256 => mapping(bytes32 => bytes32)) public refs` with a
`refsBatch(repoId, bytes32[] names)` view). The guest never computes a storage
proof: revm's `SLOAD` asks the DB for an already-hashed slot, the oracle records
the `(address, slot)` pair, and the host fetches `eth_getProof` for those keys —
keccak derivation happens in EVM bytecode, not in the proof layer. One batched
view call that touches N refs is better than N calls (one tx, one proof per
touched account). Two practical bounds: `eth_getProof` is chunked at 1000
storage keys per request (no correctness cliff), and the witness grows with
slots × trie depth, so keep `refsBatch` bounded and paginate for large ref
tables. Use `bytes32` ref names (a single-word mapping key) rather than `string`.

**Blob/anchor half.** `blobAnchorOf` / `blobLocationsOf` are plain storage
reads and fit the same recipe. The blob bytes are fetched by versioned hash
(any source) and checked with `sha256(pack) == anchorRoot`, so **Steel proves
the refs/anchor state at a recent block and the hash proves the bytes are that
anchor**. A dependent (autoresearch) does both: it syncs the pack, checks the
hash, and carries the Steel journal as the proof that the repo it synced from is
the chain's repo at that block. Two verified facts worth recording:

- the EIP-4844 point-evaluation precompile (`0x0a`) **works inside a Steel
  guest** (revm's arkworks BLS12-381 fallback; no `c-kzg`/`blst` build) and
  returns the same 64 bytes as on the host — `crates/steel-core/tests/kzg_precompile.rs`.
  So the KZG check *can* run in-guest instead of paying ~3M gas to
  `BlobKzg.sol`, at the cost of guest cycles.
- **a Steel guest cannot currently see the block's blob versioned hashes.**
  `to_block_env` wires `excess_blob_gas` but the type-3 tx `blob_versioned_hashes`
  list is not in the proof set, and `blobhash(i)` inside guest revm needs it.
  So "this commitment belongs to block N" is a small upstream addition to
  `to_block_env`; until then, bind the versioned hash through the **anchor
  contract's own storage** (which is exactly what `blobHashes()` is), and check
  the blob bytes against it off-guest / in-guest by hash.

### 3.5 What already exists vs. what is new

Exists and reusable as-is:
- blob payload framing + 31-byte packing + manifest/root convention
  (`PRAWNAB1`, JS + Rust);
- the in-EVM KZG blob verifier (`BlobKzg.sol`, ~3M gas);
- blob anchor on `PrawnaGateway` (`setBlobAnchor`/`extendBlobAnchor`/
  `repostBlobs`/`blobLocations`);
- the repost system (`@prawna/repost`) and the gate (`BlobGate.sol` +
  `blobgate.js`);
- Steel commitment/verifier plumbing (steel-restole).

New work (ordered):
1. `BlobGit` registry contract: repoId, refs, ACL + EIP-712 signature check
   (reuse `eth/utils/auth`'s `AuthCore` pattern), push with blob check.
2. `git-remote-prawna` helper (Node or Rust; Node reuses `@prawna/publisher` +
   `@prawna/repost` directly).
3. Rust: `crates/prawna-blob` client helpers for fetching/verifying a repo
   payload (so a backend or a corelay-style node can read a repo without JS).
4. Steel guest: a repo-state view (`refsBatch` + `blobAnchor` +
   `blobLocations`) whose journal is the 96-byte Steel commitment **followed by
   the refs/anchor payload**, plus a `BlobGitVerifier` contract that checks the
   commitment and then asserts the appended payload. Read a *recent* block
   (≤8191 blocks / beacon ≤27 h); archival reads are not provable through
   `Steel.validateCommitment`. steel-restole's `blobgit_read.rs` is the worked
   example; the guest seam is `steel-guest-test::app<E: SteelGuestEnv>`.
5. Repost integration: the pack's anchor is registered with `@prawna/repost`;
   a repo's blobs are only fetchable while its oldest blob is inside
   `BlobGate.DEFAULT_MAX_AGE`, and a dependent should treat a stale anchor as
   unavailable (repost it or refuse).
6. Consumer bridge (blobvernance autoresearch): a `RepoDependency` verifier that
   takes the Steel journal `commitment ‖ (repoId, refNames, commits, anchorRoot,
   blobCount)`, asserts the refs/anchor, and binds the synced pack bytes to
   `anchorRoot` by hash. This is the first non-Git-remote consumer and the reason
   Steel is in the design at all.

### 3.6 Why this is cheap

A 1 MB repo is ~8.3 blobs ≈ $0.015 at the observed mainnet blob base fee
(126,976 usable bytes per blob vs ~209 gas/byte for contract code). The ref
update is one small transaction plus the blob gas; push authorization is one
signature; reading it is a native `eth_call` + hash check, and a dependent
system that must trust it carries a Steel proof over the ref state plus the pack
hash. Most repos fit in one or a few blobs.

## 4. Change log

- **v5 (2026-12-25)** — Base unblocked: steel-restole `2bf9b76` adds
  `BASE_MAINNET_CHAIN_SPEC` (8453) and `BASE_SEPOLIA_CHAIN_SPEC` (84532). The
  spec is a **projection** of the OP fork ladder onto the Ethereum `SpecId`
  ladder (risc0-op-steel was never vendored), so its configIDs differ from
  upstream's — pinned in `BlobGitVerifier.t.sol` with the "don't mix provers"
  rule (both upstream OP-steel digests as explicit negatives, `52232df`), the
  two projection gaps (RIP-7212 0x100 pre-Azul; OP tx semantics), and the
  anvil `--network ethereum` harness note; plus the tail-strictness rule
  (`abi.decode` ignores trailing data, so a grown tail would silently decode —
  now rejected). 22 Foundry tests in the verifier suite (128 across prawna).
- **v4 (2026-12-25)** — steel-restole's guest landed (`dee88c0`) on risc0/Ziren/
  Airbender; §3.4 records the FINAL journal layout (flat `abi_encode_params`
  tail, plus `blobHashes`, two parallel arrays), the `BlobGitRead` seam, the
  pinned test vector, the Airbender keccak-journal deviation, and `prawna`'s
  `BlobGitVerifier.sol` (14 tests). Flags the target-chain blocker: Steel's
  chain-spec list has no Base (8453) entry, and prawna targets Base — asked
  steel-restole to add it; bridge is mainnet/Sepolia/Hoodi-testable meanwhile.
  Also records corelay's **converse** early-return rule: a preflight must not
  *default* on a failed read that decides which branch to take
  (`unwrap_or(false)` on `enforced`, `unwrap_or(DEFAULT_MAX_AGE)` on `maxAgeOf`),
  the same underlying mistake as the parked-gate false refusal — treating
  "couldn't read the branch condition" as a branch outcome.
- **v3 (2026-12-25)** — Steel's role corrected per the user: **Steel is not an
  accessibility aid** (Ethereum gives repo availability natively — refs are
  contract storage, blobs are content-addressed by versioned hash, and any
  client reads them with plain `eth_call` + a hash check). Steel is the **proof
  bridge for systems that *depend on* a repo**: blobvernance's autoresearch
  syncs files from a Git repo and needs a proof that (a) the files are the
  repo's committed bytes and (b) the repo state it builds on is chain state at a
  proven block. §3.4 reframed accordingly: two halves (Steel journal of
  `refsBatch` + anchor; hash/KZG binding of the pack to the anchor root), and a
  new work item: a `RepoDependency` verifier for autoresearch that consumes the
  journal and the synced pack. Also records that the messaging gate hook landed
  (`6ad651a`) with the ZK note in the contract's NatSpec.
- **v2 (2026-12-25)** — §3.4 rewritten after steel-restole reviewed the design
  against a real reference implementation (`crates/steel-core/tests/blobgit_read.rs`,
  `edcd98a`) and a KZG-in-guest test (`kzg_precompile.rs`):
  - **the journal must append the refs/anchor payload**, because
    `Steel.Commitment` is `(id, digest, configID)` and binds only the block —
    `Steel.validateCommitment` cannot tell a verifier what a repo's refs are;
  - **no archival reads**: `validateBlockCommitment` reverts past ~8191 blocks
    (EIP-2935 window, ~27 h), and beacon commitments are bounded too, so the
    public read is "repo as of a recent block", not "as of last month";
  - confirmed the nested-mapping refs need no special handling (revm SLOAD →
    oracle records the pre-hashed slot → host fetches `eth_getProof`), and that
    a batched `refsBatch` is the right shape; keep it bounded, use `bytes32` names;
  - confirmed the 0x0a precompile works inside a Steel guest, and that a guest
    currently **cannot** see a block's blob versioned hashes (so bind the
    versioned hash via the anchor contract's `blobHashes()` storage, not via
    `blobhash(i)` in-guest).
- v1 (2026-12-25) — initial: blob gate summary, messaging/corelay adapters, Git
  over blobs with refs on-chain and Steel public reads.
