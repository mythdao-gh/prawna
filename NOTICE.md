# Notices

The prawna project itself is MIT licensed (see `LICENSE`), with one subtree
exception: `packages/e2e/fixtures/safe-ts/` vendors the Safe web client under
GPL-3.0 (see `packages/e2e/fixtures/safe-ts/NOTICE.md`); it is a test fixture
and is not part of any prawna distributable.

This repository contains a Rust port of **Roadroller 2.1.0**
(<https://github.com/lifthrasiir/roadroller>), Copyright 2021 Kang Seonghoon,
licensed under the MIT License. The port lives in `crates/prawna-roll` and
`crates/prawna-roll-cli`; the wire format is versioned and may diverge from
upstream in the future (see `PLAN.md`, decision D-1).

`crates/prawna-roll/src/tokens.rs` is a port of the vendored `js-tokens`
(<https://github.com/lydell/js-tokens>), Copyright 2014–2020 Simon Lydell,
licensed under the MIT License.

`packages/publisher` and `packages/e2e` depend on **kzg-wasm**
(<https://github.com/acolytec3/kzg-wasm>), a WASM build of `c-kzg-4844`,
licensed under the MIT License, used for EIP-4844 KZG commitments and blob
proofs when publishing blob payloads.

`crates/prawna-min` derives from **pobf** (property-first JS obfuscator),
ported from the author's own `portal-hot` checkout
(`~/gx/Code-local/portal-hot/pobf`) as the minification variant described
in `PLAN.md` R-2: the obfuscation-only tiers (VM/WASM lowering, lexicon
shuffling, random Symbols) are deliberately not ported; bundle-scoped
properties become deterministic short names instead.

MIT License text:

> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in
> all copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.
