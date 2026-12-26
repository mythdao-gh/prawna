# PLAN: blob-gated apps + Git hosting over the blob anchor system

Status: draft v1 · 2026-12-25
Depends on: `contracts/src/BlobKzg.sol`, `contracts/src/BlobGate.sol`,
`@prawna/repost`, the `PRAWNAB1` blob payload, `crates/prawna-blob` (Rust).

This document covers three consumers of the same on-blob system:

1. **the blob gate** (landed, prawna) — an app refusing to transact when its
   own frontend is no longer reconstructible from chain-committed blobs;
2. **messaging / corelay chat** — adopt the gate for their write paths and
   the blob transport for history (coordination notes, §2);
3. **Git hosting over blobs** — repos as packed blob payloads, refs on-chain,
   push = blob check + signature check, usable as a git remote, and provable
   with Steel (steel-restole) for public reads (§3).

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

Nothing here blocks on §3: the gate landed, and the two adapters are small.

## 3. Git hosting over the blob anchor system

The goal: a repo is a blob payload, its refs are on-chain state, and
`git push`/`git fetch` work through a remote helper. Cheap because most repos
fit in a handful of blobs (126,976 usable bytes per blob), and public
availability is provable with Steel instead of trusting an RPC.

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

### 3.4 Public accessibility via Steel proofs

A public reader should not have to trust the RPC that answered the ref lookup.
The Steel path (steel-restole) proves *state*, then `revm` executes a view call
inside the guest against that proven state:

- guest reads the repo's ref table + anchor (an EIP-1186 storage proof against
  a block hash committed in the journal — Steel's existing `EthEvmEnv` /
  `Contract::new(...).call_builder(...)`), runs `refs(repoId)` (or the anchor's
  `blobAnchor()`/`blobLocations()`) through its revm view call, and commits
  the 96-byte `Steel` commitment `(id, digest, configID)`;
- the on-chain `Steel.sol` verifier checks the commitment; a reader who wants
  "repo R at block N says ref X is commit C" calls the verifier instead of an
  RPC. This is the same pattern steel-restole already runs (block/beacon/
  history inputs, three backends);
- the blob bytes themselves are fetched by versioned hash (any source) and
  checked against `sha256(pack) == blobAnchor` (or the full KZG check), so the
  Steel proof over *state* plus the content hash over *data* is a complete
  public-read verification with no trusted RPC.
- Cost note: Steel proves EVM state reads, not 400 KB of blob bytes, so the
  split is: Steel = "this repo's refs/anchor are what the chain says at block
  N"; hash/KZG = "these bytes are that anchor".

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
4. Steel guest: a repo-state view (`refs` + `blobAnchor` + `blobLocations`)
   committed as a Steel journal; on-chain check via the existing Steel
   verifier.
5. Repost integration: the pack's anchor is registered with `@prawna/repost`;
   a repo is only "publicly fetchable" while its oldest blob is inside
   `BlobGate.DEFAULT_MAX_AGE`.

### 3.6 Why this is cheap

A 1 MB repo is ~8.3 blobs ≈ $0.015 at the observed mainnet blob base fee
(126,976 usable bytes per blob vs ~209 gas/byte for contract code). The ref
update is one small transaction plus the blob gas; push authorization is one
signature; a public read is a Steel proof over the ref state plus a hash check
over the pack. Most repos fit in one or a few blobs.
