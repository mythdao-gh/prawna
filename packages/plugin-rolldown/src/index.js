// Rolldown plugin owning the prawna pipeline (PLAN.md R-5).
//
// One plugin drives all three output modes:
//   - "dev":      pass through unchanged (stock dev experience)
//   - "ipfs":     minify + loader-transform + compress, emit a chunk set
//                 loadable from an IPFS gateway
//   - "onchain":  the same, plus a publish manifest the publisher consumes
//
// The pipeline: bundle (Rolldown) -> prawna-min -> loader assemble ->
// Roadroller compress (onchain/ipfs) -> manifest.

import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { assemble } from "@prawna/loader";
import { readFileSync } from "node:fs";

// packages/plugin-rolldown/src -> repo root is ../../..
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const MIN_CLI = path.join(ROOT, "target/release/prawna-min-cli");
const ROLL_CLI = path.join(ROOT, "target/release/prawna-roll-cli");

/**
 * @param {{ mode?: "dev"|"ipfs"|"onchain", optimize?: number }} options
 */
export function prawna(options = {}) {
  const mode = options.mode ?? "dev";
  const optimize = options.optimize ?? (mode === "onchain" ? 1 : 0);

  return {
    name: "prawna",

    // dev mode: do nothing at all — Rolldown/Vite behave exactly as stock
    ...(mode === "dev" ? {} : {
      // after bundling, run the pipeline on the entry chunk
      async generateBundle(outputOptions, bundle) {
        const entries = Object.entries(bundle).filter(
          ([, c]) => c.type === "chunk" && c.isEntry
        );
        for (const [, chunk] of entries) {
          const source = chunk.code;

          // 1. prawna-min (via the Rust CLI; keeps the passes native)
          const minned = runCli(MIN_CLI, source, []);

          // 2. loader transform: treat the whole minified bundle as one
          // module (post-bundle there is a single module graph root)
          const { chunks, entry } = assemble(
            [{ path: "bundle.js", source: minned }],
            "bundle.js"
          );

          if (mode === "onchain" || mode === "ipfs") {
            // 3. Roadroller-compress each chunk BODY, keeping the register
            // metadata readable so the loader can walk deps without decoding
            const compressed = {};
            for (const [id, src] of Object.entries(chunks)) {
              compressed[id] = compressChunk(ROLL_CLI, src, optimize);
            }

            // 4. manifest
            const manifest = {
              mode,
              entry,
              chunks: Object.fromEntries(
                Object.entries(compressed).map(([id, src]) => [
                  id,
                  { bytes: new TextEncoder().encode(src).length },
                ])
              ),
              totalBytes: Object.values(compressed).reduce(
                (a, c) => a + new TextEncoder().encode(c).length,
                0
              ),
            };
            this.emitFile({
              type: "asset",
              fileName: "prawna-manifest.json",
              source: JSON.stringify(manifest, null, 2),
            });
            for (const [id, src] of Object.entries(compressed)) {
              this.emitFile({ type: "asset", fileName: `chunks/${id}.js`, source: src });
            }
          }

          // replace the entry chunk with a bootstrap that loads the entry
          // chunk through the loader. For onchain the provider is the chain
          // (EIP-1193 via the gateway); for ipfs it fetches chunk files.
          if (mode === "onchain" || mode === "ipfs") {
            const bootstrap = buildBootstrap(mode, entry);
            chunk.code = bootstrap;
            this.emitFile({
              type: "asset",
              fileName: "loader-runtime.js",
              source: runtimeSource(),
            });
          } else {
            chunk.code = minned;
          }
        }
      },
    }),
  };
}

function runtimeSource() {
  return readFileSync(
    path.join(ROOT, "packages/loader/src/runtime.js"),
    "utf-8"
  );
}

/**
 * The bootstrap: an inline script that wires the loader runtime to the right
 * provider and loads the entry chunk. Kept minimal — the runtime is a shared
 * emitted asset, not duplicated per chunk (O-4).
 */
function buildBootstrap(mode, entry) {
  if (mode === "onchain") {
    // provider: EIP-1193 + gateway address come from the page's config; the
    // bootstrap expects `globalThis.__prawna = { gateway, provider }` set by
    // the hosting page (see packages/e2e for the wiring)
    return `import { load, chainProviderFromConfig } from "../loader-runtime.js";
const cfg = globalThis.__prawna ?? {};
load(${JSON.stringify(entry)}, chainProviderFromConfig(cfg.gateway, cfg.provider ?? globalThis.ethereum))
  .then((ns) => { globalThis.__prawnaLoaded = ns; });`;
  }
  // ipfs: fetch chunk files relative to a gateway root
  return `import { load } from "../loader-runtime.js";
const root = (globalThis.__prawna ?? {}).ipfsGateway ?? "./chunks/";
const provider = { async fetch(id) {
  const r = await fetch(root + id + ".js");
  if (!r.ok) throw new Error("chunk " + id + " not found");
  return r.text();
} };
load(${JSON.stringify(entry)}, provider).then((ns) => { globalThis.__prawnaLoaded = ns; });`;
}

function runCli(bin, input, args) {
  try {
    return execFileSync(bin, [...args, "-o", "-", "-"], {
      input,
      maxBuffer: 64 * 1024 * 1024,
    }).toString();
  } catch (e) {
    throw new Error(`prawna: ${path.basename(bin)} failed: ${e.message}`);
  }
}

/**
 * Compress a chunk's body with Roadroller, keeping the register metadata
 * (`deps`, `signature`) readable so the loader's prefetch can walk the
 * dependency graph without decompressing. The body becomes an eval'd
 * Roadroller decoder returning the body source, which the loader evaluates
 * at link time.
 */
function compressChunk(rollCli, chunkSource, optimize) {
  const m = chunkSource.match(
    /^(__register\(function\(__import, __export, __reexportAll\) \{\n)([\s\S]*)(\n\}, \{ deps: [\s\S]*)$/
  );
  if (!m) return runCli(rollCli, chunkSource, ["-O", String(optimize), "-q"]);
  const [, prefix, body, suffix] = m;
  // Roadroller the body with the "return" action so it decodes to source
  const rolled = runCli(rollCli, body, ["-O", String(optimize), "-q", "-a", "return", "-t", "js"]);
  return `${prefix}return (${rolled.trim()})${suffix}`;
}

export default prawna;
