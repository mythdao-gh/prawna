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

function instantiate(id, source, namespaces) {
  const namespace = {};
  const cells = new Map(); // export name -> { value }

  const __export = (name, value) => {
    // live binding that survives __reexportAll descriptor copies: the
    // getter must keep observing later __export calls for the same name.
    // Store the value on a per-namespace cell map; the getter reads through
    // it, so re-exporting (re-calling __export) updates the same cell and
    // every copied descriptor (which closes over `cells`, not the value)
    // stays live.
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

  // evaluate the chunk body
  const fn = new Function("__register", `return (${source})`);
  const chunk = fn((body, meta) => ({ body, meta }));
  chunk.body(__import, __export, __reexportAll);

  namespaces.set(id, namespace);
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
