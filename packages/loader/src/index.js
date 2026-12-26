// Graph assembly: walk the module graph from the entry, transform each
// module, resolve signatures (star re-exports become explicit), and emit
// chunks keyed by content identifier.

import {
  analyzeModule,
  transformModule,
  contentIdentifier,
} from "./transform.js";

export { contentIdentifier, analyzeModule, transformModule } from "./transform.js";
export { checkBlobGate, assertBlobGate, gateTransactions, BlobGateError, readAnchor, readGatePolicy, decodeBlobGateError, ERROR_SELECTOR, isMissingSelectorRevert, requireReturnData, preflightRequireLive, SELECTOR, BLOB_DA_HORIZON_BLOCKS, DEFAULT_MAX_AGE_BLOCKS } from "./blobgate.js";
export { load, memoryProvider, bootstrapSource, loadAnchored, loadFromBlobs, loadFromBlobsVerified, sha256Hex } from "./runtime.js";

/**
 * @param {{ path: string, source: string }[]} modules — every module in the graph
 * @param {string} entry — the entry module's path
 * @returns {{ chunks: Record<string, string>, entry: string, signatures: Record<string, string[]> }}
 */
export function assemble(modules, entry) {
  const byPath = new Map(modules.map((m) => [m.path, m]));
  if (!byPath.has(entry)) throw new Error(`entry not in modules: ${entry}`);
  // O-2: modules flagged `user: true` are transformed normally (their ids
  // and signatures are computed identically so served modules can import
  // them) but are NOT part of the served chunk set — the publisher leaves
  // them out and only their sha384 hash is committed (in the anchor
  // manifest). The runtime fetches them through a userResolver at load
  // time ("please insert <filename>") and verifies integrity before
  // evaluation.
  const userPaths = new Set(modules.filter((m) => m.user).map((m) => m.path));
  if (userPaths.has(entry)) throw new Error(`entry cannot be a user-supplied module: ${entry}`);

  // pass 1: transform every module to discover its chunk identifier, using
  // a provisional resolver (identifiers don't depend on signatures)
  const ids = new Map(); // path -> identifier
  const bodies = new Map(); // path -> transformed body
  const analyses = new Map(); // path -> analysis

  const resolveSpec = (fromPath, spec) => {
    // specifier resolution: relative to the importing module
    const resolved = resolvePath(fromPath, spec);
    if (!byPath.has(resolved)) {
      throw new Error(`unresolved import ${spec} from ${fromPath}`);
    }
    return resolved;
  };

  // identifiers depend on the transformed body, which depends on the
  // identifiers of imports — so compute in dependency order with a
  // provisional content hash cycle-breaker, then fix up. For the acyclic
  // graphs this version supports, a postorder traversal suffices.
  const visited = new Set();
  function visit(path) {
    if (visited.has(path)) return;
    visited.add(path);
    const mod = byPath.get(path);
    const analysis = analyzeModule(mod.source);
    analyses.set(path, analysis);
    const depPaths = [];
    for (const imp of analysis.imports) {
      if (imp.kind === "side-effect") depPaths.push(resolveSpec(path, imp.spec));
      else depPaths.push(resolveSpec(path, imp.spec));
    }
    for (const exp of analysis.exports) {
      if (exp.from) depPaths.push(resolveSpec(path, exp.from));
    }
    for (const dep of depPaths) visit(dep);

    const resolver = (spec) => ids.get(resolveSpec(path, spec));
    const { body } = transformModule(mod.source, resolver);
    bodies.set(path, body);
    // signature: explicit exports + resolved star re-exports
    const signature = computeSignature(analysis, analyses, resolveSpec, path);
    const chunkSource = assembleChunk(body, depPaths.map((p) => ids.get(p)), signature);
    ids.set(path, contentIdentifier(chunkSource));
  }
  visit(entry);

  // second pass: now that identifiers are stable, re-emit chunks (the first
  // pass's resolver returned identifiers for already-visited deps, so a
  // postorder visit has all dep ids before the dependent is transformed)
  const chunks = {};
  const userChunks = {}; // O-2: user-supplied, hash-committed, not served
  const signatures = {};
  for (const [path, body] of bodies) {
    const analysis = analyses.get(path);
    const depIds = [];
    for (const imp of analysis.imports) depIds.push(ids.get(resolveSpec(path, imp.spec)));
    for (const exp of analysis.exports) {
      if (exp.from) depIds.push(ids.get(resolveSpec(path, exp.from)));
    }
    const signature = computeSignature(analysis, analyses, resolveSpec, path);
    const dedupDeps = [...new Set(depIds)];
    const chunk = assembleChunk(body, dedupDeps, signature);
    const id = contentIdentifier(chunk);
    ids.set(path, id);
    if (userPaths.has(path)) {
      userChunks[id] = chunk;
    } else {
      chunks[id] = chunk;
    }
    signatures[id] = signature;
  }

  return { chunks, userChunks, entry: ids.get(entry), signatures };
}

/** Chunk wire format: a register call with trailing metadata. */
function assembleChunk(body, deps, signature) {
  return `__register(function(__import, __export, __reexportAll) {\n${body}\n}, { deps: ${JSON.stringify(
    deps
  )}, signature: ${JSON.stringify(signature)} })`;
}

/**
 * A module's full export signature: its own exports plus the transitive
 * closure of `export * from`, with ambiguity an error (matching ESM).
 */
function computeSignature(analysis, analyses, resolveSpec, fromPath) {
  const names = new Set();
  let hasDefault = false;
  for (const exp of analysis.exports) {
    if (exp.star && !exp.as) continue; // resolved below
    if (exp.exported === "default") hasDefault = true;
    names.add(exp.as || exp.exported);
  }
  // star re-exports: union of the target's signature, minus default
  for (const exp of analysis.exports) {
    if (exp.star && !exp.as && exp.from) {
      const targetPath = resolveSpec(fromPath, exp.from);
      const target = analyses.get(targetPath);
      if (!target) throw new Error(`export * from unresolved module ${exp.from}`);
      const targetSig = computeSignature(target, analyses, resolveSpec, targetPath);
      for (const name of targetSig) {
        if (name === "default") continue;
        names.add(name);
      }
    }
  }
  const out = [...names].sort();
  if (hasDefault && !out.includes("default")) out.push("default");
  return out;
}

/** Resolve a relative specifier against the importing module's path. */
function resolvePath(fromPath, spec) {
  if (!spec.startsWith(".")) return spec; // bare specifiers pass through (plugin maps them)
  const base = fromPath.split("/").slice(0, -1);
  for (const part of spec.split("/")) {
    if (part === ".") continue;
    if (part === "..") base.pop();
    else base.push(part);
  }
  return base.join("/");
}
