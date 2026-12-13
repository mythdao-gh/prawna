// Throwaway diagnostic: full load of the fixture graph with per-chunk minify.
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { assemble } from "@prawna/loader";
import { load, memoryProvider } from "@prawna/loader/runtime";
import { execFileSync } from "node:child_process";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE = path.join(HERE, "fixtures/safe-ts");
const ROOT = path.resolve(HERE, "../..");
const MIN_CLI = path.join(ROOT, "target/release/prawna-min-cli");

const modules = [];
const walk = (dir, prefix) => {
  for (const e of readdirSync(dir)) {
    const p = path.join(dir, e);
    if (statSync(p).isDirectory()) walk(p, prefix ? `${prefix}/${e}` : e);
    else if (e.endsWith(".js") || e.endsWith(".json")) {
      const rel = prefix ? `${prefix}/${e}` : e;
      modules.push({ path: rel, source: readFileSync(p, "utf-8") });
    }
  }
};
walk(path.join(FIXTURE, "js"), "");
const { chunks, entry: entryId } = assemble(modules, "config/gateway.js");
const minned = {};
for (const [id, src] of Object.entries(chunks)) {
  minned[id] = execFileSync(MIN_CLI, ["-", "--no", "properties"], { input: src, maxBuffer: 1 << 28 }).toString();
}
const ns = await load(entryId, memoryProvider(minned));
console.log("load OK, keys:", Object.keys(ns).length);
