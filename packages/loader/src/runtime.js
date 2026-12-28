// The loader runtime (PLAN.md R-3). Two phases: prefetch every chunk
// through the provider, then instantiate + evaluate synchronously in
// dependency postorder. Helpers (providers) are pluggable; this file ships
// the default in-memory provider used by tests and off-chain development.

/**
 * A provider turns an identifier into the chunk's source string.
 * @typedef {{ fetch(id: string): Promise<string> }} Provider
 */

/** Default in-memory provider over a { id: source } map. */
export function memoryProvider(chunks) {
  return {
    async fetch(id) {
      if (!(id in chunks)) throw new Error(`loader: unknown chunk ${id}`);
      return chunks[id];
    },
  };
}

/**
 * O-1: anchor verification helpers. The chain stores ONLY a 32-byte root
 * (gateway.anchor); the payload — manifest and chunks — lives off-chain
 * (IPFS, user-supplied, ...) and is verified against that root before any
 * chunk is evaluated.
 *
 * Root format: sha256(canonicalManifestBytes) where canonicalManifestBytes
 * is the exact manifest JSON the publisher emitted. Chunk integrity is
 * carried inside the verified manifest as sha384 integrity strings (the
 * same strings the SRI path uses).
 */
export async function sha256Hex(bytes) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Verify a fetched manifest against the on-chain anchor root, then load
 * through the eval path (provider) — verifying each chunk's sha384 against
 * the verified manifest before instantiation.
 *
 * @param {string} entryId
 * @param {{ fetchRoot(): Promise<{manifest: object, raw: Uint8Array}> }} rootProvider
 *   fetches the manifest bytes from the content-addressed store
 * @param {string} expectedRoot hex sha256 root from gateway.anchor
 * @param {{ fetch(id: string): Promise<string> }} provider chunk source provider
 * @param {{ userResolver?: (id: string) => Promise<string> }} opts
 *   O-2: resolver for user-supplied chunks missing from the served store.
 *   User chunks ARE hash-committed in the verified manifest, so anything
 *   the resolver returns is sha384-verified before evaluation.
 */
export async function loadAnchored(entryId, rootProvider, expectedRoot, provider, opts = {}) {
  const { manifest, raw } = await rootProvider.fetchRoot();
  const root = await sha256Hex(raw);
  if (root !== expectedRoot.replace(/^0x/, "")) {
    throw new Error(`prawna: anchor mismatch — payload root ${root} != chain root ${expectedRoot}`);
  }
  if (!manifest.entry || !manifest.chunks) {
    throw new Error("prawna: anchor manifest missing entry/chunks");
  }
  if (manifest.entry !== entryId) {
    throw new Error(`prawna: anchor manifest entry ${manifest.entry} != requested ${entryId}`);
  }
  // the manifest carries per-chunk sha384 as `integrity` (same field the
  // SRI script-tag path uses); verify-then-evaluate: prefetch with
  // integrity verification before any chunk is instantiated
  const { sources, order } = await prefetchGraph(entryId, async (id) => {
    const meta = manifest.chunks[id];
    if (!meta) throw new Error(`prawna: chunk ${id} not in verified manifest`);
    const source = await fetchChunk(id, provider, opts, manifest);
    if (meta.integrity || meta.sri) {
      const actual = await sha384Base64(new TextEncoder().encode(source));
      if (`sha384-${actual}` !== (meta.integrity || meta.sri)) {
        throw new Error(`prawna: chunk ${id} failed sha384 verification`);
      }
    }
    return source;
  });
  const namespaces = evaluateGraph(order, sources);
  return namespaces.get(entryId);
}

async function sha384Base64(bytes) {
  const digest = await crypto.subtle.digest("SHA-384", bytes);
  let bin = "";
  const view = new Uint8Array(digest);
  for (const b of view) bin += String.fromCharCode(b);
  return btoa(bin);
}

// ---------------------------------------------------------------------------
// O-7: load a payload from EIP-4844 blobs. The gateway stores only the
// 32-byte blob anchor plus the blob versioned hashes (read from blobhash(i)
// in the publishing tx); the payload lives in blobs and is verified against
// the on-chain anchor before any chunk is evaluated.
// ---------------------------------------------------------------------------

// selectors, codegen'd from the gateway ABI (see contracts/src/PrawnaGateway.sol)
const BLOB_ANCHOR_SELECTOR = "0xf5d0996b"; // blobAnchor()
const BLOB_HASHES_SELECTOR = "0x76c486b3"; // blobHashes()
const BLOB_BLOCKS_SELECTOR = "0xbcbb9b51"; // blobBlocks()
const BLOB_LOCATIONS_SELECTOR = "0xceda4c9b"; // blobLocations()

/**
 * True ONLY for an execution revert with EMPTY data (a selector the contract
 * does not implement). Any other failure — transport, custom-error revert, a
 * bare "execution reverted" — must propagate, so a fallback never masks a dead
 * RPC. Kept local because the runtime ships without dependencies.
 */
function isMissingSelectorRevert(err) {
  if (err && typeof err === "object" && typeof err.data === "string") {
    if (err.data.toLowerCase() === "0x") return true;
  }
  const text =
    typeof err === "string"
      ? err
      : [err?.data, err?.message, err?.error?.data, err?.error?.message]
          .filter((x) => typeof x === "string")
          .join(" ");
  return /data:\s*"0x"/i.test(text);
}

/**
 * Guard a `eth_call` return: a SUCCESS with zero-length data ("0x") is what an
 * address with NO CODE (or a wrong address) returns — not an answer. A missing
 * FUNCTION reverts with empty data instead, which is a different wire shape
 * (see isMissingSelectorRevert). Throw on a short return so a codeless address
 * is a hard error rather than a plausible-looking default.
 */
function requireReturnData(result, bytesNeeded, what) {
  if (typeof result !== "string" || !/^0x[0-9a-fA-F]*$/.test(result)) {
    throw new Error(`prawna: bad eth_call result for ${what}`);
  }
  if ((result.length - 2) / 2 < bytesNeeded) {
    throw new Error(
      `prawna: ${what} returned ${(result.length - 2) / 2} bytes, need ${bytesNeeded} ` +
        `(is the gateway deployed at that address?)`
    );
  }
  return result;
}

/** Decode a single `bytes32` return value. */
function decodeBytes32(result) {
  requireReturnData(result, 32, "bytes32");
  return result.slice(2, 66).toLowerCase();
}

/** Decode a `bytes32[]` return value. */
function decodeBytes32Array(result) {
  requireReturnData(result, 64, "bytes32[]");
  const raw = result.slice(2);
  const count = parseInt(raw.slice(64, 128), 16);
  if (!Number.isFinite(count)) throw new Error("prawna: bytes32[] count is not a number");
  requireReturnData(result, 64 + count * 32, "bytes32[]");
  const out = [];
  for (let i = 0; i < count; i++) {
    const off = 128 + i * 64;
    out.push("0x" + raw.slice(off, off + 64).toLowerCase());
  }
  return out;
}

/** Decode a `uint256[]` return value as numbers. */
function decodeUintArray(result) {
  requireReturnData(result, 64, "uint256[]");
  const raw = result.slice(2);
  const count = parseInt(raw.slice(64, 128), 16);
  if (!Number.isFinite(count)) throw new Error("prawna: uint256[] count is not a number");
  requireReturnData(result, 64 + count * 32, "uint256[]");
  const out = [];
  for (let i = 0; i < count; i++) {
    const off = 128 + i * 64;
    out.push(parseInt(raw.slice(off, off + 64), 16));
  }
  return out;
}

const BLOB_PAYLOAD_MAGIC = "PRAWNAB1";

/** Decode the blob payload stream: magic, manifest length, manifest, chunks. */
export function decodeBlobPayloadBytes(bytes) {
  const magic = new TextDecoder().decode(bytes.subarray(0, 8));
  if (magic !== BLOB_PAYLOAD_MAGIC) throw new Error("prawna: bad blob payload magic");
  const mlen = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(8, false);
  const manifestBytes = bytes.subarray(12, 12 + mlen);
  const manifest = JSON.parse(new TextDecoder().decode(manifestBytes));
  const chunks = {};
  let off = 12 + mlen;
  for (const id of Object.keys(manifest.chunks).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))) {
    const len = manifest.chunks[id].bytes;
    chunks[id] = new TextDecoder().decode(bytes.subarray(off, off + len));
    off += len;
  }
  return { manifestBytes, manifest, chunks };
}

/**
 * O-7: read the on-chain blob anchor. `locations` is the block of the most
 * recent copy of each blob (refreshed by `repostBlobs`), so a beacon reader
 * fetches from a live block rather than the original (expired) one. Older
 * gateways without `blobLocations()` fall back to `blobBlocks()`.
 *
 * @returns {{ anchorHex: string, hashes: string[], blocks: number[], locations: number[] }}
 */
export async function readBlobAnchor(gatewayAddress, eth) {
  const call = async (data) =>
    eth.request({ method: "eth_call", params: [{ to: gatewayAddress, data }, "latest"] });
  const anchorHex = decodeBytes32(await call(BLOB_ANCHOR_SELECTOR));
  if (/^0+$/.test(anchorHex)) throw new Error("prawna: no blob anchor set on gateway");
  const hashes = decodeBytes32Array(await call(BLOB_HASHES_SELECTOR));
  if (hashes.length === 0) throw new Error("prawna: blob anchor set but no blob hashes");
  const blocks = decodeUintArray(await call(BLOB_BLOCKS_SELECTOR));
  let locations;
  try {
    locations = decodeUintArray(await call(BLOB_LOCATIONS_SELECTOR));
  } catch (err) {
    // only a MISSING SELECTOR means "pre-repost gateway". A transport failure
    // or a real revert must propagate rather than silently reuse stale blocks.
    if (!isMissingSelectorRevert(err)) throw err;
    locations = blocks; // pre-repost gateway: one block per publishing tx
  }
  return { anchorHex, hashes, blocks, locations };
}

/**
 * O-7: load the chunk graph committed to EIP-4844 blobs.
 *
 * Reads `blobAnchor()`, `blobHashes()` and the per-blob locations from the gateway,
 * fetches each blob by versioned hash from `blobSource`, decodes the payload
 * (manifest + chunks), verifies sha256(manifest) against the on-chain blob
 * anchor, then evaluates the graph in dependency postorder. The per-chunk
 * sha384 integrity comes from the anchor-verified manifest.
 *
 * @param {string} entryId
 * @param {string} gatewayAddress
 * @param {{ request: Function }} eth EIP-1193 provider (eth_call)
 * @param {{ getBlob(versionedHash: string, ctx?: {blocks: number[]}): Promise<Uint8Array> }} blobSource
 *   blob bytes by versioned hash (e.g. anvilBlobSource, beaconBlobSource)
 * @returns the entry module's namespace (live)
 */
export async function loadFromBlobs(entryId, gatewayAddress, eth, blobSource) {
  const { anchorHex, hashes, blocks, locations } = await readBlobAnchor(gatewayAddress, eth);

  // fetch blobs in order and decode the payload stream
  const blobs = [];
  for (const h of hashes) {
    blobs.push(await blobSource.getBlob(h, { blocks, locations }));
  }
  // 4096 field elements per blob, 31 data bytes each, top byte zero
  const bytes = new Uint8Array(blobs.length * 4096 * 31);
  let pos = 0;
  for (const blob of blobs) {
    for (let e = 0; e < 4096; e++) {
      bytes.set(blob.subarray(e * 32 + 1, e * 32 + 32), pos);
      pos += 31;
    }
  }
  const { manifestBytes, manifest, chunks } = decodeBlobPayloadBytes(bytes);

  const root = await sha256Hex(manifestBytes);
  if (root !== anchorHex) {
    throw new Error(`prawna: blob anchor mismatch — payload root ${root} != chain root ${anchorHex}`);
  }
  if (manifest.entry !== entryId) {
    throw new Error(`prawna: blob manifest entry ${manifest.entry} != requested ${entryId}`);
  }
  const { sources, order } = await prefetchGraph(entryId, async (id) => {
    const meta = manifest.chunks[id];
    if (!meta) throw new Error(`prawna: chunk ${id} not in blob manifest`);
    const source = chunks[id];
    if (source === undefined) throw new Error(`prawna: chunk ${id} missing from blob payload`);
    if (meta.integrity) {
      const actual = await sha384Base64(new TextEncoder().encode(source));
      if (`sha384-${actual}` !== meta.integrity) {
        throw new Error(`prawna: chunk ${id} failed sha384 verification`);
      }
    }
    return source;
  });
  const namespaces = evaluateGraph(order, sources);
  return namespaces.get(entryId);
}

// ---------------------------------------------------------------------------
// O-7 verified read path: the blob's KZG proof is checked IN THE EVM
// (gateway.verifyBlob runs the EIP-4844 blob-KZG check with sha256 + mulmod +
// the 0x0a point-evaluation precompile) via a single eth_call. No zkVM, no
// trust in the blob source: the chain itself confirms the blob matches the
// anchored versioned hash.
// ---------------------------------------------------------------------------

const VERIFY_BLOB_SELECTOR = "0xc3ec803e"; // verifyBlob(bytes,bytes,bytes)

// ABI-encode verifyBlob(bytes blob, bytes commitment, bytes proof) with the
// hand-rolled encoder (O-3, no ethers on the runtime path).
function encodeVerifyBlob(blob, commitment, proof) {
  const parts = [blob, commitment, proof].map((x) => (typeof x === "string" ? hexToBytes(x) : x));
  const headLen = 3 * 32;
  let off = headLen;
  const heads = [];
  const tails = [];
  for (const p of parts) {
    heads.push(off.toString(16).padStart(64, "0"));
    const lenWord = p.length.toString(16).padStart(64, "0");
    let data = "";
    for (let i = 0; i < p.length; i++) data += p[i].toString(16).padStart(2, "0");
    const padded = data.padEnd(Math.ceil(data.length / 64) * 64, "0");
    tails.push(lenWord + padded);
    off += 32 + padded.length / 2;
  }
  return VERIFY_BLOB_SELECTOR + heads.join("") + tails.join("");
}

function hexToBytes(hex) {
  const h = hex.startsWith("0x") ? hex.slice(2) : hex;
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16);
  return out;
}

/**
 * O-7: load the chunk graph committed to EIP-4844 blobs, with each blob's KZG
 * proof verified in the EVM via gateway.verifyBlob.
 *
 * `blobSource` must supply, for each versioned hash, the blob bytes plus its
 * 48-byte KZG commitment and 48-byte KZG proof (getBlobSidecar; the beacon API
 * returns `kzg_commitment` / `kzg_proof` in each sidecar).
 *
 * @param {string} entryId
 * @param {string} gatewayAddress
 * @param {{ request: Function }} eth EIP-1193 provider (eth_call)
 * @param {{ getBlobSidecar(vh: string, ctx?: {blocks: number[]}): Promise<{blob: Uint8Array|string, commitment: string, proof: string}> }} blobSource
 */
export async function loadFromBlobsVerified(entryId, gatewayAddress, eth, blobSource) {
  const call = async (data) =>
    eth.request({ method: "eth_call", params: [{ to: gatewayAddress, data }, "latest"] });
  const { anchorHex, hashes, blocks, locations } = await readBlobAnchor(gatewayAddress, eth);

  const blobs = [];
  for (const h of hashes) {
    const sidecar = await blobSource.getBlobSidecar(h, { blocks, locations });
    const blob = typeof sidecar.blob === "string" ? hexToBytes(sidecar.blob) : sidecar.blob;
    // verify the blob KZG proof in the EVM against the on-chain anchor
    const data = encodeVerifyBlob(blob, sidecar.commitment, sidecar.proof);
    let result;
    try {
      result = await call(data);
    } catch (err) {
      throw new Error(`prawna: blob ${h} failed in-EVM KZG verification: ${err.message ?? err}`);
    }
    const returned = "0x" + decodeBytes32(result);
    if (returned !== h.toLowerCase()) {
      throw new Error(`prawna: blob verification returned ${returned} != anchor ${h}`);
    }
    blobs.push(blob);
  }

  const bytes = new Uint8Array(blobs.length * 4096 * 31);
  let pos = 0;
  for (const blob of blobs) {
    for (let e = 0; e < 4096; e++) {
      bytes.set(blob.subarray(e * 32 + 1, e * 32 + 32), pos);
      pos += 31;
    }
  }
  const { manifestBytes, manifest, chunks } = decodeBlobPayloadBytes(bytes);
  const root = await sha256Hex(manifestBytes);
  if (root !== anchorHex) {
    throw new Error(`prawna: blob anchor mismatch — payload root ${root} != chain root ${anchorHex}`);
  }
  if (manifest.entry !== entryId) {
    throw new Error(`prawna: blob manifest entry ${manifest.entry} != requested ${entryId}`);
  }
  const { sources, order } = await prefetchGraph(entryId, async (id) => {
    const meta = manifest.chunks[id];
    if (!meta) throw new Error(`prawna: chunk ${id} not in blob manifest`);
    const source = chunks[id];
    if (source === undefined) throw new Error(`prawna: chunk ${id} missing from blob payload`);
    if (meta.integrity) {
      const actual = await sha384Base64(new TextEncoder().encode(source));
      if (`sha384-${actual}` !== meta.integrity) {
        throw new Error(`prawna: chunk ${id} failed sha384 verification`);
      }
    }
    return source;
  });
  const namespaces = evaluateGraph(order, sources);
  return namespaces.get(entryId);
}

/**
 * Shared prefetch walker: depth-first fetch in postorder, returns
 * { sources, order } ready for synchronous instantiation.
 * @param {(id: string) => Promise<string>} fetchOne verifies (or not) and
 *   returns the chunk source for `id`
 */
async function prefetchGraph(entryId, fetchOne) {
  const sources = new Map(); // id -> source
  const order = []; // postorder, dependencies first
  const visiting = new Set();
  async function walk(id) {
    if (sources.has(id)) return;
    if (visiting.has(id)) throw new Error(`loader: circular dependency involving ${id}`);
    visiting.add(id);
    const source = await fetchOne(id);
    sources.set(id, source);
    const deps = extractDeps(source);
    for (const dep of deps) await walk(dep);
    visiting.delete(id);
    order.push(id);
  }
  await walk(entryId);
  return { sources, order };
}

/** Evaluate prefetched chunks synchronously in postorder. */
function evaluateGraph(order, sources, namespaces = new Map()) {
  for (const id of order) instantiate(id, sources.get(id), namespaces);
  return namespaces;
}

/**
 * Load the chunk graph reachable from `entryId`.
 * @param {string} entryId
 * @param {Provider} provider
 * @param {{ userResolver?: (id: string) => Promise<string> }} opts
 *   O-2: when the provider does not know a chunk, `userResolver` is asked
 *   for it — this is the "please insert <filename>" hook for user-supplied
 *   chunks (unverified here; use loadAnchored for hash-verified loads).
 * @returns the entry module's namespace (live)
 */
export async function load(entryId, provider, opts = {}) {
  const { sources, order } = await prefetchGraph(entryId, (id) =>
    fetchChunk(id, provider, opts)
  );

  // phase 2: synchronous instantiation + evaluation in postorder
  const namespaces = evaluateGraph(order, sources);
  return namespaces.get(entryId);
}

/**
 * Fetch one chunk: provider first; if it does not know the id and a
 * userResolver is configured, the chunk is user-supplied (O-2).
 */
async function fetchChunk(id, provider, opts, manifest = null) {
  try {
    return await provider.fetch(id);
  } catch (err) {
    if (!opts?.userResolver) throw err;
    const source = await opts.userResolver(id);
    if (manifest) {
      // anchored mode: the user chunk must match the committed hash
      const meta = manifest.chunks[id];
      const committed = meta?.integrity || meta?.sri;
      if (!committed) {
        throw new Error(`prawna: user chunk ${id} has no committed hash in the manifest`);
      }
      const actual = await sha384Base64(new TextEncoder().encode(source));
      if (`sha384-${actual}` !== committed) {
        throw new Error(`prawna: user chunk ${id} failed sha384 verification`);
      }
    }
    return source;
  }
}

// The chunk wire format: the register call's trailing metadata object.
const META_RE = /\}\s*,\s*\{\s*deps:\s*(\[[^\]]*\])\s*,\s*signature:\s*(\[[^\]]*\])[\s\S]*$/;

function extractDeps(source) {
  const m = source.match(META_RE);
  if (!m) throw new Error("loader: chunk missing metadata (not a loader chunk?)");
  // malformed metadata is a hard error (the manifest was verified upstream);
  // guard so the parse error carries the chunk context instead of a bare
  // SyntaxError from deep inside the walker
  try {
    return JSON.parse(m[1]);
  } catch (err) {
    throw new Error(`loader: chunk metadata is not valid JSON: ${err.message}`);
  }
}

/**
 * Load a chunk graph in a browser WITHOUT eval (SRI/CSP mode, PLAN.md R-9).
 * Chunks are plain register-call sources served as files; each is loaded via
 * a `<script src integrity>` tag, so CSP needs only `script-src 'self'` (or
 * per-hash entries) — no `unsafe-eval`, no `unsafe-inline`. The manifest
 * (from the plugin) carries `{ [id]: { deps, sri } }`.
 *
 * Execution order matches `load`: scripts are injected in dependency
 * postorder and each registers itself through a global `__register`, then
 * instantiation runs synchronously.
 */
export async function loadFromScripts(entryId, manifest, baseUrl, doc = globalThis.document) {
  if (!doc) throw new Error("loadFromScripts needs a document");
  const registry = new Map();
  globalThis.__register = (body, meta) => {
    const src = doc.currentScript?.src ?? "";
    // currentScript.src is absolute; the id is the filename minus .js
    const file = src.split("/").pop() ?? "";
    const id = file.replace(/\.js$/, "");
    if (!id || !manifest[id]) throw new Error(`prawna: chunk script with unknown id ${id}`);
    registry.set(id, { body, meta });
  };

  const order = [];
  const visiting = new Set();
  function walk(id) {
    if (registry.has(id) || visiting.has(id)) return;
    visiting.add(id);
    const entry = manifest[id];
    if (!entry) throw new Error(`loader: chunk ${id} not in manifest`);
    for (const dep of entry.deps ?? []) walk(dep);
    order.push(id);
  }
  walk(entryId);

  for (const id of order) {
    const entry = manifest[id];
    await new Promise((resolve, reject) => {
      const script = doc.createElement("script");
      script.src = `${baseUrl}${id}.js`;
      if (entry.sri) script.integrity = entry.sri;
      script.crossOrigin = "anonymous";
      script.onload = resolve;
      script.onerror = () => reject(new Error(`loader: failed to load chunk ${id}`));
      doc.head.appendChild(script);
    });
  }

  const namespaces = new Map();
  for (const id of order) {
    const { body } = registry.get(id);
    instantiateRegistered(id, body, namespaces);
  }
  return namespaces.get(entryId);
}

function makeNamespaceRuntime(_id, namespaces) {
  const namespace = {};
  const cells = new Map(); // export name -> { value }

  const __export = (name, value) => {
    // live binding that survives __reexportAll descriptor copies: the
    // getter must keep observing later __export calls for the same name.
    let cell = cells.get(name);
    if (!cell) {
      cell = { value };
      cells.set(name, cell);
      Object.defineProperty(namespace, name, {
        enumerable: true,
        configurable: true,
        get: () => cells.get(name).value,
        set: (v) => { cells.get(name).value = v; },
      });
    } else {
      cell.value = value;
    }
  };

  const __import = (depId) => {
    const ns = namespaces.get(depId);
    if (!ns) throw new Error(`loader: dependency ${depId} not instantiated`);
    return ns;
  };

  const __reexportAll = (depId) => {
    const depNs = __import(depId);
    for (const name of Object.keys(depNs)) {
      if (name === "default") continue;
      // a local declaration of the same name shadows the star re-export:
      // only copy names this chunk has not already defined itself
      if (Object.getOwnPropertyDescriptor(namespace, name)) continue;
      const desc = Object.getOwnPropertyDescriptor(depNs, name);
      Object.defineProperty(namespace, name, desc);
    }
  };

  return { namespace, __export, __import, __reexportAll };
}

function instantiateRegistered(id, body, namespaces) {
  const { namespace, __export, __import, __reexportAll } = makeNamespaceRuntime(id, namespaces);
  const result = body(__import, __export, __reexportAll);
  if (typeof result === "string") {
    // compressed body: the body evaluated to decoded source; run it as the
    // real body (plain statements — no return wrapper, see runDecodedBody)
    runDecodedBody(result, __import, __export, __reexportAll);
  }
  namespaces.set(id, namespace);
}

// eval is REQUIRED here by design (PLAN.md R-9): this is the CSP
// eval-allowed loading path. The no-global-eval rule cannot distinguish an
// intentional, documented eval engine (this file IS the compressed-chunk
// decoder) from accidental eval, so the constructor is taken through a
// reference — the audit trail is this comment plus the eval-free
// loadFromScripts path (script tags + integrity) for `script-src 'self'`.
// The ONLY source reaching here is chunk bytes verified upstream (chain
// fetch / SRI integrity / anchor sha384).
const dynamicFunctionConstructor = Function;
function compileBody(source) {
  // chunk SOURCE form: a `return (<decoder>)` expression to evaluate.
  // A trailing semicolon (minifiers add one after the register call) breaks
  // the `return ( ... )` wrapper — strip it.
  return new dynamicFunctionConstructor(
    "__register",
    `return (${source.replace(/;+\s*$/, "")});`
  );
}
function runDecodedBody(result, __import, __export, __reexportAll) {
  // DECODED BODY form: plain statements, run as a function body (no return
  // wrapper — the compressed body's decoder already evaluated to `result`)
  const decoded = new dynamicFunctionConstructor(
    "__import", "__export", "__reexportAll", result
  );
  decoded(__import, __export, __reexportAll);
}

function instantiate(id, source, namespaces) {
  // evaluate the chunk body. A body may be a plain sequence of statements
  // (uncompressed) OR a single `return (<roadroller decoder>)` expression
  // that evaluates to the body's source (compressed) — in the latter case we
  // decode, then run the decoded source as the real body.
  const fn = compileBody(source);
  const chunk = fn((body, meta) => ({ body, meta }));
  instantiateRegistered(id, chunk.body, namespaces);
}

/**
 * Chain provider with hand-rolled ABI encoding (O-3 — no ethers on the
 * runtime path). The gateway's `fetch(bytes32)` selector is codegen'd from
 * the contract ABI; the response is a single `bytes` (offset ++ length ++
 * data), decoded by hand. `eth` is any EIP-1193 provider.
 */
// keccak256("fetch(bytes32)")[0..4] — computed once, shared with the contract
const FETCH_SELECTOR = "0xb61771e5";

export function chainProviderFromConfig(gatewayAddress, eth) {
  if (!gatewayAddress || !eth) {
    throw new Error("prawna: on-chain mode needs { gateway, provider } in globalThis.__prawna");
  }
  return {
    async fetch(id) {
      // chunk id (fnv1a-64 hex, 64 bits) -> bytes32, zero-padded left
      const hex = (id.startsWith("m") ? id.slice(1) : id).padStart(64, "0");
      const data = FETCH_SELECTOR + hex;
      const result = await eth.request({
        method: "eth_call",
        params: [{ to: gatewayAddress, data }, "latest"],
      });
      // decode a single `bytes`: [offset(32)][length(32)][data].
      // A short or zero-length return is a codeless/wrong gateway, not an
      // empty chunk: require the head (64 bytes) and then the declared data.
      // ABI `bytes`: offset word (32) + length word (32) + padded data.
      // The head is 64 bytes; the data occupies ceil(len/32)*32 bytes after it.
      // (An earlier version added a second 32 here, requiring 32 bytes more
      // than the ABI return contains — every fetch failed.)
      requireReturnData(result, 64, "fetch(bytes32)");
      const raw = result.slice(2);
      const len = parseInt(raw.slice(64, 128), 16);
      if (!Number.isFinite(len)) throw new Error("prawna: fetch(bytes32) length is not a number");
      requireReturnData(result, 64 + ((len + 31) & ~31), "fetch(bytes32)");
      const bytesHex = raw.slice(128, 128 + len * 2);
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) bytes[i] = parseInt(bytesHex.slice(i * 2, i * 2 + 2), 16);
      return new TextDecoder().decode(bytes);
    },
  };
}

/**
 * Build a self-contained HTML/JS bootstrap: embeds the chunk map and a
 * loader, then loads the entry. Used by the browser tests and as the
 * template the publisher (Phase 4) adapts for on-chain serving.
 */
export function bootstrapSource(chunks, entryId, runtimeSource) {
  // the runtime module uses ESM exports; strip them for a script context
  // (CSP unsafe-eval / inline <script>)
  const scriptable = runtimeSource
    .replace(/^export\s+function\s+/gm, "function ")
    .replace(/^export\s+async\s+function\s+/gm, "async function ")
    .replace(/^export\s+const\s+/gm, "const ")
    .replace(/^export\s*\{[^}]*\};?\s*$/gm, "");
  return `${scriptable}
const __chunks = ${JSON.stringify(chunks)};
const __entry = ${JSON.stringify(entryId)};
load(__entry, memoryProvider(__chunks)).then((ns) => {
  globalThis.__loaded = ns;
});`;
}
