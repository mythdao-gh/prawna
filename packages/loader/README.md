# @prawna/loader

The ESM-to-custom-loader layer (PLAN.md R-3). After the module graph is
minified, this package rewrites every module's imports/exports into calls
to a configurable **Helper** — a custom import function — and emits a
runtime that loads the whole graph in two phases.

## Concepts

- **Helper**: the build-time-configurable runtime import function. A Helper
  has an async `fetch(identifier) -> source` half (the *provider*) and a
  naming half (the *identifier scheme*). The default is a local in-memory
  provider; a chain provider (EIP-1193 calls) is a drop-in (Phase 4).
- **Identifier**: the build-time name of a chunk. Default: a content hash
  (`fnv1a64` of the transformed source), so identical modules share a chunk
  and every chunk is self-verifying.
- **Signature**: the set of names a module exports. All signatures are known
  at build time, so star re-exports become explicit, statically-resolved
  bindings (ambiguity = build error, matching ESM).

## Runtime contract (two phases)

`load(entryIdentifier, provider)`:

1. **Prefetch**: every chunk reachable from the entry is `fetch`ed (async,
   depth-first), sources cached by identifier. `eval`-based chunk
   evaluation stays legal under a CSP that allows `unsafe-eval` for the
   loader itself.
2. **Link**: modules are instantiated and evaluated synchronously in
   postorder (dependencies before dependents), matching ESM semantics for
   the acyclic graphs this version supports. Cycles are a documented
   unsupported subset for now (see PROGRESS.md).

## Supported module syntax

- `import { a, b as c } from "m"` / `import def from "m"` / `import * as ns from "m"` / `import "m"`
- `export const/let/var/function/class/default`
- `export { a, b as c }` / `export { x } from "m"` / `export * from "m"` / `export * as ns from "m"`

Live bindings: an imported binding reads the exporter's current value
(getters), so `export let counter; counter++` is visible to importers —
within the acyclic constraint above.
