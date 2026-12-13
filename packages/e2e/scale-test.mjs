// Phase 6 scale-test fixture driver (PLAN.md R-7).
//
// Fixture A: the Safe web client TS slice, vendored at pinned commit
// 27395349689750728182021b5fa7502f24aee7f0 (decision D-3, GPL-3.0 — see
// NOTICE.md in this directory). The repo's own build system (Next.js) is
// not reproduced; instead the type-stripped JS tree (js/, produced by oxc
// via rolldown/experimental from the vendored TS) is assembled through the
// prawna loader (npm externals map to stub chunks via import-map.json).
// The point is scale: 1600+ real production modules through assemble ->
// prawna-min -> load (graph evaluates) -> Roadroller sample.
//
// Fixture B: a generated app at single-digit-MB source (PLAN.md: testless
// generated app), driven behaviorally end-to-end.

import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { assemble } from "@prawna/loader";
import { memoryProvider, load } from "@prawna/loader/runtime";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE = path.join(HERE, "fixtures/safe-ts");
const ROOT = path.resolve(HERE, "../..");
const MIN_CLI = path.join(ROOT, "target/release/prawna-min-cli");
const ROLL_CLI = path.join(ROOT, "target/release/prawna-roll-cli");

/** Build the module list the loader assembles: all js/ modules. */
function collectModules() {
  const modules = [];
  const walk = (dir, prefix) => {
    for (const e of readdirSync(dir)) {
      const p = path.join(dir, e);
      if (statSync(p).isDirectory()) {
        walk(p, prefix ? `${prefix}/${e}` : e);
      } else if (e.endsWith(".js") || e.endsWith(".json")) {
        const rel = prefix ? `${prefix}/${e}` : e;
        modules.push({ path: rel, source: readFileSync(p, "utf-8") });
      }
    }
  };
  walk(path.join(FIXTURE, "js"), "");
  return modules;
}

/** Entry selection: a widely-imported config module. */
function pickEntry() {
  for (const cand of ["config/gateway.js", "config/constants.js"]) {
    if (existsSync(path.join(FIXTURE, "js", cand))) return cand;
  }
  throw new Error("no fixture entry found");
}

async function fixtureA() {
  console.log("== Fixture A: Safe TS slice (pinned 2739534) ==");
  const modules = collectModules();
  const entry = pickEntry();
  const totalBytes = modules.reduce((a, m) => a + m.source.length, 0);
  console.log(`modules: ${modules.length}, source total: ${(totalBytes / 1e6).toFixed(2)} MB, entry: ${entry}`);

  const t0 = Date.now();
  const { chunks, entry: entryId } = assemble(modules, entry);
  const chunkIds = Object.keys(chunks);
  const chunkBytes = Object.values(chunks).reduce((a, c) => a + c.length, 0);
  console.log(`assemble: ${chunkIds.length} chunks, ${(chunkBytes / 1e6).toFixed(2)} MB, ${((Date.now() - t0) / 1000).toFixed(1)}s`);

  // minify each chunk through the CLI
  const t1 = Date.now();
  const minned = {};
  for (const [id, src] of Object.entries(chunks)) {
    minned[id] = execFileSync(MIN_CLI, ["-"], { input: src, maxBuffer: 1 << 28 }).toString();
  }
  const minBytes = Object.values(minned).reduce((a, c) => a + c.length, 0);
  console.log(`prawna-min: ${(minBytes / 1e6).toFixed(2)} MB (${((minBytes / chunkBytes) * 100).toFixed(1)}%), ${((Date.now() - t1) / 1000).toFixed(1)}s`);

  // behavioral: the whole graph must load and evaluate
  const t2 = Date.now();
  const ns = await load(entryId, memoryProvider(minned));
  console.log(`load: OK in ${Date.now() - t2}ms (namespace keys: ${Object.keys(ns).length})`);

  // compress a sample (full-set -O1 would take hours at this size)
  const sampleIds = chunkIds.slice(0, 50);
  const t3 = Date.now();
  let rawSample = 0;
  let packedSample = 0;
  for (const id of sampleIds) {
    const src = minned[id];
    rawSample += Buffer.byteLength(src);
    const packed = execFileSync(ROLL_CLI, ["-O0", "-a", "return", "-t", "js", "-"], {
      input: src, maxBuffer: 1 << 28,
    }).toString();
    packedSample += Buffer.byteLength(packed);
  }
  const ratio = packedSample / rawSample;
  console.log(`roadroller sample (${sampleIds.length} chunks, -O0): ${(rawSample / 1024).toFixed(0)} KB -> ${(packedSample / 1024).toFixed(0)} KB (ratio ${(ratio * 100).toFixed(1)}%), ${((Date.now() - t3) / 1000).toFixed(1)}s`);

  const projected = Math.round(minBytes * ratio);
  console.log(`projected compressed payload: ${(projected / 1024).toFixed(0)} KB`);
  return { modules: modules.length, chunks: chunkIds.length, minBytes, projected };
}

// ---------------------------------------------------------------------------
// Fixture B: generated single-digit-MB app (PLAN.md: testless, behavioral).
// ---------------------------------------------------------------------------
function generatedApp(targetBytes) {
  const modules = [];
  const nModules = Math.ceil(targetBytes / 2100); // ~2.1KB per module
  for (let i = 0; i < nModules; i++) {
    const body = [];
    for (let j = 0; j < 30; j++) {
      body.push(`export function f${i}_${j}(x) { return x * ${j + 1} + ${i}; }`);
    }
    const dep = i > 0 ? `import { f${i - 1}_0 } from "./m${i - 1}.js";` : "";
    const use = i > 0 ? `export const chain = f${i - 1}_0(2) + f${i}_0(3);` : `export const chain = f0_0(3);`;
    modules.push({ path: `src/m${i}.js`, source: `${dep}\n${body.join("\n")}\n${use}\n` });
  }
  modules.push({
    path: "src/index.js",
    source: `import { chain } from "./m${nModules - 1}.js";\nexport const total = chain;\n`,
  });
  return { modules, entry: "src/index.js" };
}

async function fixtureB(targetBytes) {
  console.log(`\n== Fixture B: generated ${(targetBytes / 1e6).toFixed(1)} MB app ==`);
  const { modules, entry } = generatedApp(targetBytes);
  const totalBytes = modules.reduce((a, m) => a + m.source.length, 0);
  console.log(`modules: ${modules.length}, source total: ${(totalBytes / 1e6).toFixed(2)} MB`);

  const t0 = Date.now();
  const { chunks, entry: entryId } = assemble(modules, entry);
  const chunkBytes = Object.values(chunks).reduce((a, c) => a + c.length, 0);
  console.log(`assemble: ${Object.keys(chunks).length} chunks, ${(chunkBytes / 1e6).toFixed(2)} MB, ${((Date.now() - t0) / 1000).toFixed(1)}s`);

  const t1 = Date.now();
  const minned = {};
  for (const [id, src] of Object.entries(chunks)) {
    minned[id] = execFileSync(MIN_CLI, ["-"], { input: src, maxBuffer: 1 << 28 }).toString();
  }
  const minBytes = Object.values(minned).reduce((a, c) => a + c.length, 0);
  console.log(`prawna-min: ${(minBytes / 1e6).toFixed(2)} MB (${((minBytes / chunkBytes) * 100).toFixed(1)}%), ${((Date.now() - t1) / 1000).toFixed(1)}s`);

  // behavioral check: chain_i = f_{i-1}(2) + f_i(3) where f_i(x) = x*(1) + i
  // f_i(x) with j=0 is x*1 + i = x + i; chain_0 = f0(3) = 3;
  // chain_i = (2 + i - 1) + (3 + i) = 2i + 4
  const ns = await load(entryId, memoryProvider(minned));
  const nChain = modules.length - 1; // last module before index.js
  const expected = 2 * (nChain - 1) + 4;
  if (ns.total !== expected) {
    throw new Error(`behavior mismatch: total=${ns.total} expected=${expected}`);
  }
  console.log(`load: OK, behavioral value correct (total=${ns.total})`);

  // compress everything at -O0 (generated code compresses fast)
  const t3 = Date.now();
  let raw = 0;
  let packed = 0;
  for (const src of Object.values(minned)) {
    raw += Buffer.byteLength(src);
    const p = execFileSync(ROLL_CLI, ["-O0", "-a", "return", "-t", "js", "-"], {
      input: src, maxBuffer: 1 << 28,
    }).toString();
    packed += Buffer.byteLength(p);
  }
  console.log(`roadroller (all chunks, -O0): ${(raw / 1e6).toFixed(2)} MB -> ${(packed / 1e6).toFixed(2)} MB (ratio ${((packed / raw) * 100).toFixed(1)}%), ${((Date.now() - t3) / 1000).toFixed(1)}s`);
  console.log(`on-chain deploy cost at measured 209 gas/B: ~$${((packed * 209 * 1.005e-9 * 1661.425)).toFixed(2)} (expected MISS — O-1 anchor mode is the fix)`);
  return { packed, raw };
}

// ---------------------------------------------------------------------------
const onlyA = process.argv.includes("--a");
const onlyB = process.argv.includes("--b");
const sizeIdx = process.argv.indexOf("--size");
const bSize = sizeIdx > -1 ? Number(process.argv[sizeIdx + 1]) : 2_000_000;

if (!onlyB) await fixtureA();
if (!onlyA) await fixtureB(bSize);
console.log("\nSCALE PROOF OK");
