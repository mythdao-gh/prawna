# Fixture licensing

## Safe web client TS slice (`fixtures/safe-ts/`)

Vendored snapshot of `safe-global/safe-wallet-monorepo` at pinned commit
`27395349689750728182021b5fa7502f24aee7f0` (decision D-3 in PLAN.md).

- **License**: GNU GPL-3.0 (the upstream `apps/web` package license and the
  repository LICENSE both apply to the vendored sources).
- **Scope**: TS sources from `apps/web/src` (services, features, store,
  utils, config) plus the `@safe-global/{store,utils,views,theme}` workspace
  packages they alias-import. Test suites, stories, and generated build
  artifacts are excluded; a handful of modules with out-of-tree imports are
  replaced by clearly-marked stub files (`prawna scale-fixture stub`).
- **Purpose**: a Phase 6 scale/stress fixture (PLAN.md R-7). It is NOT a
  production deployment target and NOT redistributed as part of any prawna
  artifact; it exists in-repo to exercise the pipeline against real
  production code. If prawna were ever distributed as a package, this
  directory must be excluded (GPL contagion) or the license accepted.
- The `js/` subdirectory is derived from the vendored TS by type-stripping
  (oxc via `rolldown/experimental`) and import-path resolution; it carries
  the same GPL license.
- Upstream: https://github.com/safe-global/safe-wallet-monorepo
