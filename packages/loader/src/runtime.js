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
 */
export async function loadAnchored(entryId, rootProvider, expectedRoot, provider) {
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
  const sources = new Map();
  const order = [];
  const visiting = new Set();
  async function prefetch(id) {
    if (sources.has(id)) return;
    if (visiting.has(id)) throw new Error(`loader: circular dependency involving ${id}`);
    visiting.add(id);
    const meta = manifest.chunks[id];
    if (!meta) throw new Error(`prawna: chunk ${id} not in verified manifest`);
    const source = await provider.fetch(id);
    if (meta.integrity || meta.sri) {
      const actual = await sha384Base64(new TextEncoder().encode(source));
      if (`sha384-${actual}` !== (meta.integrity || meta.sri)) {
        throw new Error(`prawna: chunk ${id} failed sha384 verification`);
      }
    }
    sources.set(id, source);
    const deps = extractDeps(source);
    for (const dep of deps) await prefetch(dep);
    visiting.delete(id);
    order.push(id);
  }
  await prefetch(entryId);
  const namespaces = new Map();
  for (const id of order) instantiate(id, sources.get(id), namespaces);
  return namespaces.get(entryId);
}

async function sha384Base64(bytes) {
  const digest = await crypto.subtle.digest("SHA-384", bytes);
  let bin = "";
  const view = new Uint8Array(digest);
  for (const b of view) bin += String.fromCharCode(b);
  return btoa(bin);
}

/**
 * Load the chunk graph reachable from `entryId`.
 * @param {string} entryId
 * @param {Provider} provider
 * @returns the entry module's namespace (live)
 */
export async function load(entryId, provider) {
  const sources = new Map(); // id -> source
  const order = []; // postorder, dependencies first
  const visiting = new Set();

  async function prefetch(id) {
    if (sources.has(id)) return;
    if (visiting.has(id)) throw new Error(`loader: circular dependency involving ${id}`);
    visiting.add(id);
    const source = await provider.fetch(id);
    sources.set(id, source);
    const deps = extractDeps(source);
    for (const dep of deps) await prefetch(dep);
    visiting.delete(id);
    order.push(id);
  }
  await prefetch(entryId);

  // phase 2: synchronous instantiation + evaluation in postorder
  const namespaces = new Map(); // id -> namespace
  for (const id of order) {
    instantiate(id, sources.get(id), namespaces);
  }
  return namespaces.get(entryId);
}

// The chunk wire format: the register call's trailing metadata object.
const META_RE = /\}\s*,\s*\{\s*deps:\s*(\[[^\]]*\])\s*,\s*signature:\s*(\[[^\]]*\])[\s\S]*$/;

function extractDeps(source) {
  const m = source.match(META_RE);
  if (!m) throw new Error("loader: chunk missing metadata (not a loader chunk?)");
  return JSON.parse(m[1]);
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
    // compressed body: decode returned source and run it as the body
    const decoded = new Function("__import", "__export", "__reexportAll", result);
    decoded(__import, __export, __reexportAll);
  }
  namespaces.set(id, namespace);
}

function instantiate(id, source, namespaces) {
  // evaluate the chunk body. A body may be a plain sequence of statements
  // (uncompressed) OR a single `return (<roadroller decoder>)` expression
  // that evaluates to the body's source (compressed) — in the latter case we
  // decode, then run the decoded source as the real body.
  const fn = new Function("__register", `return (${source})`);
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
      // decode a single `bytes`: [offset(32)][length(32)][data]
      const raw = result.slice(2);
      const len = parseInt(raw.slice(64, 128), 16);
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
