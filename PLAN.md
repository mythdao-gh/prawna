# Prawna toolkit — build plan

Date: 2026-12-01. Status: approved with the decisions recorded at the end;
implementation state lives in `PROGRESS.md`.

## Verdict

Build order is proven in six phases, riskiest first. Phase 1 ports Roadroller to
Rust and measures compression ratio on a megabyte-scale app, because every on-chain
cost target depends on that number. Phase 4 stores a chunk on a Base fork and
measures gas, because the $1 deploy target may need design changes. Each later
phase hardens one layer: minifier, loader, contracts, plugin, scale. On approval
this file freezes as the plan, and `PROGRESS.md` opens as the living log of
implementation state and gotchas. All packages start at 0.0.1 per versioning
policy; nothing here is published.

## Vocabulary

- **Chunk**: one compressed payload stored as code in one deployed contract.
- **Gateway**: the upgradeable contract cluster that serves chunks and the loader.
- **Helper**: the configurable runtime import function the loader emits calls to.
- **Identifier**: the build-time name of a chunk, default `keccak256` of its bytes.
- **Publisher**: the TS component that creates chunks and posts them on-chain.
- **Fixture app**: a snapshot of the Safe web client (decision D-3), single-digit
  MBs pre-minify, used in tests.

## Repository layout (proposed)

```
prawna/
  Cargo.toml               # Rust workspace
  crates/
    prawna-roll/           # R-1 Roadroller port (library)
    prawna-roll-cli/       # R-1 CLI, also the test harness
    prawna-min/            # R-2 minifier passes (SWC)
    prawna-min-cli/
  packages/
    loader/                # R-3 transform + Helper runtime
    publisher/             # R-3/R-4 ethers v6 publishing
    plugin-rolldown/       # R-5 Rolldown plugin
    plugin-vite/           # R-5 Vite wrapper over the Rolldown plugin
    e2e/                   # R-7/R-9 Anvil + browser tests
  contracts/               # R-4 Foundry project
```

Names are placeholders; rename freely in review. The repo is a compartment per
`AGENTS.md`: every niche dependency is ported in, so a fresh clone builds with
only Rust, Node, and Foundry installed.

## 1. Requirements

Source for all requirements: your request of 2026-12-01.

- **R-1 Port Roadroller to Rust** for faster compression than the JS original,
  emitting our own versioned wire format (decision D-1).
- **R-2 Build the minifier**: property shrinking, `Symbol`izing, privatizing, plus
  hoisting and dedup of static property reads, function bodies, and pure calls.
- **R-3 Build the loader layer**: transform the minified module graph into Helper
  calls, with pluggable Helpers and Identifiers, resolving star re-exports.
- **R-4 Build the Gateway**: UUPS-upgradeable, one transferable owner, EIP-5219
  serving, gzip when servable, chunks as contract code via CREATE/CREATE2.
- **R-5 Ship Vite and Rolldown plugins**: normal output for dev and IPFS,
  heavily compressed output for on-chain.
- **R-6 Keep the repo a compartment**: port Roadroller and the minifier passes
  in-repo; pobf stays a separate project with separate goals.
- **R-7 Test on Anvil forks** with the Fixture app, plus generated apps at
  target size (decision D-3).
- **R-8 Hit gas targets**: under $1 deploy, under $0.20 update on Base, priced
  per decision D-5.
- **R-9 Automate the browser end-to-end**: EIP-1193 only, CSP limited to
  `unsafe-eval`/`unsafe-inline` or matching SRI hashes.
- **R-10 Keep layers pluggable**: Roadroller port, minifier, and loader each
  usable alone, including off-chain.

## 2. The approach, requirement by requirement

### R-1 Port Roadroller to Rust

- **Approach**: port the context-mixing compressor to Rust over SWC-parsed input.
  The wire format is ours and versioned from day one (decision D-1): the port
  starts at parity with the upstream model, then the format may evolve
  independently. Speed comes from the search running natively with real threads.
- **Touches**: `crates/prawna-roll`, `crates/prawna-roll-cli`.
- **Test seam**: the CLI round trip — compress a Fixture app, decode in Node,
  diff runtime behavior against the original bundle.
- **Acceptance**: [ ] output decodes correctly in Node and browsers
  [ ] compression speed beats JS Roadroller on the Fixture app
  [ ] ratio at least matches JS Roadroller at comparable settings
- **Hard part**: bit-exact parity of the model while restructuring for speed.
  The versioned format removes the compatibility constraint after the port
  lands. Check the upstream license before porting and record attribution.

### R-2 Build the minifier

- **Approach**: port pobf's property machinery (Sites, rewrites, Lexicon) as a
  *minification* pass — names may be publicized, never obfuscated. Add three new
  passes: hoist and dedupe static property reads, dedupe function bodies into
  shared bodies plus `bind` thunks, and hoist inferred-pure calls to bundle-top
  consts. Key all bookkeeping by SWC `Ident`, never by flattened `String`, per
  the identifier-hygiene rule.
- **Touches**: `crates/prawna-min`, sharing SWC versions with `prawna-roll`.
- **Test seam**: Fixture app test suites run against transformed output.
- **Acceptance**: [ ] Fixture apps behave identically after transformation
  [ ] measurable byte reduction versus SWC minify alone
  [ ] an opt-out comment or config disables each pass independently
- **Hard part**: purity inference false positives, and the lifetime increase from
  hoisted values. `bind` thunks trade call overhead for bytes; measure both.

### R-3 Build the loader layer

- **Approach**: after minification, walk the module graph, record every module's
  export signature, then rewrite imports to Helper calls. Star re-exports become
  explicit bindings because all signatures are known at build time. Runtime is
  two-phase: prefetch chunks through the Helper, then link synchronously, which
  keeps `eth_call` asynchrony out of module evaluation and permits `eval`-based
  Roadroller payloads. The Publisher side of pluggable Identifiers turns module
  bytes into published chunks.
- **Touches**: `packages/loader`, `packages/publisher`.
- **Test seam**: a local in-memory Helper backend loading the Fixture app in a
  headless browser — no chain involved.
- **Acceptance**: [ ] Fixture app loads through a local Helper
  [ ] star re-exports resolve identically to native ESM
  [ ] a second Helper and Identifier scheme plug in by config only
- **Hard part**: cyclic imports and live bindings; the synchronous linker must
  reproduce ESM evaluation order, or document the supported subset.

### R-4 Build the Gateway

- **Approach**: one UUPS-upgradeable front contract (decision D-4; single
  transferable owner, upgrade + publish rights) implementing EIP-5219 `request`; chunk storage
  contracts hold gzip or Roadroller-compressed bytes as code, deployed by
  CREATE2 with the Identifier as salt so addresses are derivable. Serving reads
  chunks with `EXTCODECOPY`, sets `content-encoding: gzip` when acceptable.
- **Touches**: `contracts/`, `packages/publisher`.
- **Test seam**: Foundry unit tests, then an Anvil Base-fork test publishing and
  serving one chunk.
- **Acceptance**: [ ] a published chunk serves byte-exact over EIP-5219
  [ ] owner can upgrade and publish; non-owner cannot; ownership transfers
  [ ] measured gas per published KB feeds the R-8 model
- **Hard part**: the 24KB contract size cap forces chunking; bootstrap loader
  must fit in the Gateway's own code or its first chunk.

### R-5 Ship Vite and Rolldown plugins

- **Approach**: one Rolldown plugin owns the pipeline (bundle → R-2 minify →
  R-3 loader transform → R-1 compress → publish manifest). The Vite plugin wraps
  it. Output mode selects the target: dev passes through, IPFS emits compressed
  files, on-chain emits the publish manifest plus a minimal bootstrap.
- **Touches**: `packages/plugin-rolldown`, `packages/plugin-vite`.
- **Test seam**: the Fixture app's own Vite config switched to the plugin.
- **Acceptance**: [ ] dev server works unchanged
  [ ] IPFS build loads from an IPFS gateway
  [ ] on-chain build emits a manifest the Publisher consumes directly
- **Hard part**: keeping dev-mode DX identical to stock Vite while the same
  config drives the compressed build.

### R-6 Keep the repo a compartment

- **Approach**: no path dependencies outside the repo; SWC, Foundry, ethers,
  Rolldown come from registries. Roadroller and the pobf-derived passes are
  ported in with attribution. Check parent directories for `.cargo/config.toml`
  before adding any patch, and prefer patching in the parent config.
- **Touches**: workspace manifests, `CONTEXT.md` documenting the compartment.
- **Test seam**: clone into a fresh directory on another machine and build.
- **Acceptance**: [ ] fresh clone builds and tests green with no manual steps
  [ ] no absolute paths or machine-local config in the repo
- **Hard part**: Foundry and Rust toolchain version drift; pin both.

### R-7 Test on Anvil forks

- **Approach**: the Fixture app is a snapshot of the Safe web client
  (safe-global/safe-wallet-monorepo, decision D-3), vendored under
  `packages/e2e/fixtures` at a pinned commit with its license recorded. It is a
  stress test, not a production deployment: its large test suite validates
  behavioral identity through the pipeline, and it stays independently usable.
  For at-target cost validation, generated apps (no test suite needed)
  supplement it. Anvil forks Base at a pinned block; tests publish and load.
- **Touches**: `packages/e2e`, fixture under `packages/e2e/fixtures`.
- **Test seam**: this *is* the seam — one scripted `pnpm test:fork`.
- **Acceptance**: [ ] full Fixture app publishes to the fork
  [ ] full Fixture app loads from the fork in a browser
  [ ] Fixture app's own suite passes on transformed output
- **Hard part**: fork determinism and RPC rate limits; cache fork state. The
  Safe client's chain dependencies must be stubbed or pointed at the fork.

### R-8 Hit gas targets

- **Approach**: a cost model from measured gas per chunk-byte (R-4) times
  compressed size (R-1, R-2). Pricing follows decision D-5: the ETH/USD price
  is snapshotted once at project start and recorded in-repo; gas is priced at
  the pinned block's base fee, with a warning when the live fee deviates. Base
  fees are hard for an adversary to jack up, so a snapshot plus pinned fee is
  a defensible cost basis. Targets: under $1 deploy, under $0.20 update, where
  "update" means publishing only changed chunks, which CREATE2 addressing makes
  natural.
- **Touches**: `packages/publisher` gas reporter, `packages/e2e` assertions.
- **Test seam**: the R-7 fork test emits a gas report in dollars.
- **Acceptance**: [ ] deploy cost and update cost reported per run
  [ ] both under target on a Base fork at the pinned block's base fee
- **Hard part**: the targets assume a low Base base fee and a well-compressed
  Fixture app. If Phase 1 ratios are weak, the real lever is total bytes; the
  plan falls back to smaller scope or L2 selection, not to dropping the target
  silently. Mainnet support is explicitly later.

### R-9 Automate the browser end-to-end

- **Approach**: Playwright drives a real browser; the page gets only an
  EIP-1193 provider backed by Anvil — no direct RPC URLs. CSP meta allows only
  `unsafe-eval`/`unsafe-inline`, or Roadroller payloads ship as SRI-hashed
  scripts where eval is disabled.
- **Touches**: `packages/e2e`.
- **Test seam**: the Playwright suite, run in CI against the fork.
- **Acceptance**: [ ] Fixture app boots with EIP-1193 as its only network
  [ ] suite passes in both eval-allowed and SRI modes
- **Hard part**: SRI mode requires hashed script tags per chunk, which changes
  the serving path; keep it a config variant, not a second pipeline.

### R-10 Keep layers pluggable

- **Approach**: each crate and package has its own manifest and README with a
  standalone example. `prawna-roll` and `prawna-min` never import chain or
  loader code; the loader's Helper interface is the only coupling point.
- **Touches**: all manifests, per-package READMEs.
- **Test seam**: each package's standalone example runs in CI.
- **Acceptance**: [ ] Roadroller port compresses a file with no other package
  installed [ ] minifier runs as an SWC pass alone
  [ ] loader runs against a local backend off-chain
- **Hard part**: resisting convenience imports across layers as the code grows.

## 3. Phases

### Phase 1 — Compression economics are real

**Covers**: R-6 Keep the repo a compartment, R-1 Port Roadroller to Rust,
R-10 Keep layers pluggable (crate only).

**Goal**: the CLI compresses a Fixture app faster than JS Roadroller, and the
round trip proves the decoder output is correct.

**Tasks**

- Scaffold the workspace, CI, and a fresh-clone build check
- Port the Roadroller decoder wrapper and a trivial model as the tracer bullet
- Port the full context-mixing model with bit-exact output
- Add native threading to the parameter search
- Benchmark ratio and speed against JS Roadroller on the Fixture app

**Proof**: benchmark report shows correct round trip, ratio at parity, speed
ahead. The compressed byte count feeds the R-8 cost model.
**Not here**: minification, loader, anything on-chain.

### Phase 2 — The minifier shrinks the graph

**Covers**: R-2 Build the minifier, R-10 Keep layers pluggable (minifier).

**Goal**: Fixture apps pass their own tests after transformation, and bytes drop
versus SWC minify alone.

**Tasks**

- Port the pobf property machinery as a minification pass
- Add hoisting and dedup of static property reads
- Add function-body dedup with `bind` thunks
- Add inferred-pure call hoisting behind a flag
- Measure size and runtime cost on the Fixture app, with per-pass opt-outs

**Proof**: Fixture tests pass on transformed output; the size report shows the
win and feeds the R-8 model.
**Not here**: obfuscation goals (those stay in pobf), loader transform.

### Phase 3 — The loader runs a graph off-chain

**Covers**: R-3 Build the loader layer, R-10 Keep layers pluggable (loader).

**Goal**: the Fixture app loads in a headless browser through a local Helper,
with no chain involved.

**Tasks**

- Record module signatures and rewrite imports to Helper calls
- Resolve star re-exports to explicit bindings
- Build the two-phase runtime: prefetch, then synchronous link
- Ship a local in-memory Helper and Identifier scheme as defaults
- Handle cyclic imports and live bindings, or fence the subset

**Proof**: the headless browser test passes and star re-exports match native
ESM behavior.
**Not here**: contracts, publishing, compression of the chunks.

### Phase 4 — The Gateway serves a chunk on a Base fork

**Covers**: R-4 Build the Gateway, R-8 Hit gas targets (first measurement).

**Goal**: one compressed chunk is published to an Anvil Base fork and served
byte-exact over EIP-5219, with a gas number attached.

**Tasks**

- Deploy one data contract by CREATE2 and read it back as the tracer bullet
- Build the Gateway: owner, upgrade, publish, EIP-5219 request path
- Add gzip serving with correct content-encoding
- Wire the Publisher to turn Phase 1–3 output into chunk transactions
- Measure gas per KB and project deploy and update cost in dollars

**Proof**: the fork test serves the chunk and prints the cost projection
against the R-8 targets.
**Not here**: the full app, browser automation, plugin integration.

### Phase 5 — One command from app to chain

**Covers**: R-5 Ship Vite and Rolldown plugins, R-9 Automate the browser
end-to-end.

**Goal**: `vite build --mode onchain` publishes the Fixture app, and a
Playwright browser boots it with EIP-1193 as its only network.

**Tasks**

- Build the Rolldown plugin owning the whole pipeline
- Wrap it as the Vite plugin with dev, IPFS, and on-chain modes
- Add the Playwright suite with an Anvil-backed EIP-1193 provider
- Add the CSP variants: eval-allowed and SRI-hashed
- Prove dev-mode DX matches stock Vite

**Proof**: the CI run goes from Fixture source to a browser-booted app served
from the fork, in both CSP modes.
**Not here**: multi-megabyte scale, gas tuning, mainnet.

### Phase 6 — It holds at scale

**Covers**: R-7 Test on Anvil forks, R-8 Hit gas targets (final).

**Goal**: a single-digit-MB Fixture app deploys under $1 and updates under
$0.20 on a Base fork, with the whole pipeline green in CI.

**Tasks**

- Adopt the full-size Fixture app and cache fork state for determinism
- Add the per-run dollar gas report with target assertions (decision D-5)
- Generate a testless codegen app at target size for at-target cost validation
- Tune chunk sizing and compression settings against the cost model
- Cover upgrade and ownership-transfer flows in fork tests
- Evaluate mainnet readiness and record the decision

**Proof**: the gas report meets both targets at the pinned block's base fee,
and the full browser suite passes at scale.
**Not here**: mainnet deployment, multi-owner governance.

## Decisions

- **D-1 Wire format**: custom and versioned, so the compressor can be improved
  independently after the port. The port starts at model parity with upstream
  Roadroller for validation, then the format is free to evolve.
- **D-2 Naming**: crate and package names in the layout above stand.
- **D-3 Fixture app**: a snapshot of the Safe web client
  (safe-global/safe-wallet-monorepo), vendored at a pinned commit. It is a
  stress test with a large suite, not a production deployment, though
  deployment stays possible. Testless generated apps cover at-target scale.
- **D-4 Gateway upgrades**: UUPS proxy pattern.
- **D-5 Cost basis**: snapshot the ETH/USD price once at project start and
  record it in-repo; price gas at the pinned block's base fee; warn when the
  live fee deviates. Base fees are hard for an adversary to jack up.
- **D-6 Governance / beacon migration** (from `eth/PLAN-governance.md`; review
  2026-12-27, revised for the MultiBeacon design `2794f47` / `797a3cc`):
  cores are only for contracts that *can have governance*; one `MultiBeacon`
  holds a set of contracts (`bytes32 id → implementation`) and a pluggable
  governance structure gates `setImplementation` (NullStructure = frozen/“permissionless”).
  **LANDED in prawna (G-8, 2026-12-27)** — the fresh-deployment case, since
  nothing was ever deployed: `PrawnaGateway` → core behind a `GovernedProxy`
  over MultiBeacon id `prawna.Gateway`; `BlobGate` → core behind its **own**
  `GovernedProxy`/MultiBeacon id `prawna.BlobGate` (separate — one governance
  decision must not move both); `PrawnaProxy.sol` **deleted**; `PrawnaGateway`
  and `BlobGate` lost `owner`/`onlyOwner`/`authorizeUpgrade`/`transferOwnership`
  and moved their state to ERC-7201 slots (`mythdao.prawna.gateway.v1` →
  `0xfde1939f…b200`, `mythdao.prawna.blobgate.v1` → `0xcaf73211…ed00`), with a
  config gate (`authority` + bootstrap `owner`, `setAuthority`, `onlyConfig`
  consulting `IGovernanceAuthority.isAuthorized(core, caller, selector, data)`);
  the legacy ABI selectors (`enforced`, `maxAgeOf`, `blobAnchor`, `blobHashes`,
  `blobLocations`, `liveness`, `requireLive`, `requireLivePayload`) are
  unchanged and pinned by `contracts/test/Governance.t.sol`; `BlobKzg`,
  `ChunkLib` and the `create2` pieces stay unwrapped. (`BlobGit` /
  `BlobGitVerifier` moved to `mythdao-gh/blobgit` on 2026-12-30.) Foundry 144 tests (13 suites, including the new governance suite),
  loader 46, repost 5, publisher 3, all five e2e proofs green.
  prawna's disposition as decided during review:
  - **`PrawnaGateway` keeps its address** — it is the CREATE2 deployer of every
    published piece and `pieceAddressOf` uses `address(this)`, so a new address
    would orphan all published content. It migrates in place: the
    `BeaconResolver` shim is a **new implementation installed in the existing
    ERC-1967 slot via the current UUPS `upgradeTo`** (the old logic's `onlyOwner`
    gates the transition), then the old slot is cleared (never two upgrade
    authorities) and the resolver reads the MultiBeacon + the proxy's **id**
    (`prawna.Gateway`) → `beacon.implementation(id)`. **The id lives in a
    storage slot set at migration**, not an `immutable` in the shared
    implementation (PrawnaProxy is one implementation for all instances).
  - **One id: `prawna.Gateway`.** No per-id override needed on our side.
  - **`BlobGate` is a fresh deployment + re-point, on a separate beacon/id** —
    plain with no proxy slot, so its address cannot be preserved; and it must
    *not* share the gateway's governance decision (one batch swapping both
    cores would take both down). Its address is load-bearing
    (`GroupRegistry.gateOf` per group, corelay's adapter, the loader preflight,
    `@prawna/repost`, the frozen cross-repo selectors), so the re-point is a
    per-repo migration item. The four selectors stay valid while the ABI does.
  - **Not wrapped** (the general rule §4.3(1): no governance surface ⇒ plain):
    `BlobGit` (its per-repo owner is an auth domain, not governance — a
    structure over it would be a backdoor over who may push; and a new address
    is a new repo world: repoIds `keccak256(owner, name)` survive but no signer
    can authorise under a new EIP-712 domain); `BlobGitVerifier` (stateless,
    per-chain immutables `steel`/`receipts`/`imageId`); `BlobKzg`, `ChunkLib`
    (libraries); the gateway's `create2` pieces (data contracts).
  - **Correction (2026-12-27, found while re-reading §5): the loader does NOT
    read `version`.** A comment on `PrawnaGateway.version` claimed it "lets the
    loader detect a gateway upgrade mid-session", and that claim was repeated
    back to the governance plan as a fact. Grepping the tree: no read of
    `version()` (selector `0x54fd4d50`) anywhere in `packages/loader`,
    `packages/publisher`, `packages/e2e` or the Foundry tests; the loader has
    no upgrade/implementation detection at all (no ERC-1967 slot read either).
    So `version` is a cheap signal a reader *could* watch, not a hook that
    exists. The comment now says so. Consequence for the migration: nothing
    breaks if the beacon core doesn't bump it. The governance plan's requirement
    to bump it is **withdrawn** (`797a3cc`) — bumping it is optional and
    informational only.
  - prawna takes **no external dependencies** by design (no OZ) apart from the
    governance package. **Dependency pin (2026-12-28):** `eth/utils` was
    retired and split into per-package repos, so governance is consumed as a
    **commit-pinned git submodule** at `lib/governance`
    (`github.com/mythdao-gh/governance` @
    `fafd8a217e5ceac6addfde7a1cf505c256b397fa`), with the remapping
    `governance/=lib/governance/src/` — no sibling-path remapping, no
    `allow_paths`. The submodule's own `lib/forge-std` is only used by its
    tests (prawna imports only `src/`). `AuthCore` (the `auth` repo) is still
    not adopted — BlobGit keeps its inlined `SigCheck`.

## Changelog

- 2026-12-01: initial draft for review.
- 2026-12-01: approved; decisions D-1 through D-5 recorded from review.
