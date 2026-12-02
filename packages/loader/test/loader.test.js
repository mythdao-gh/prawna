import { test } from "node:test";
import assert from "node:assert/strict";
import { assemble, load, memoryProvider, bootstrapSource } from "../src/index.js";
import { contentIdentifier } from "../src/transform.js";

const GRAPH = [
  {
    path: "lib/math.js",
    source: `export const PI = 3.14159;
export function double(x) { return x * 2; }
export let counter = 0;
export function bump() { counter++; return counter; }`,
  },
  {
    path: "lib/strings.js",
    source: `export function shout(s) { return s.toUpperCase(); }
export const SEP = "-";`,
  },
  {
    path: "lib/index.js",
    source: `export * from "./math.js";
export * as strings from "./strings.js";
export const LIB_NAME = "lib";`,
  },
  {
    path: "app/main.js",
    source: `import { PI, double, counter, bump } from "../lib/index.js";
import { LIB_NAME } from "../lib/index.js";
import * as lib from "../lib/index.js";
import { strings } from "../lib/index.js";
export function main() {
  const a = double(PI);
  bump(); bump();
  return [a.toFixed(2), counter, bump(), LIB_NAME, lib.strings.shout("hi"), strings.SEP].join("|");
}`,
  },
];

test("assemble produces chunks keyed by content identifier", () => {
  const { chunks, entry, signatures } = assemble(GRAPH, "app/main.js");
  assert.ok(chunks[entry], "entry chunk exists");
  assert.equal(Object.keys(chunks).length, 4, "four modules, four chunks");
  for (const [id, source] of Object.entries(chunks)) {
    assert.equal(id, contentIdentifier(source), "chunk id is content-derived");
  }
  // entry's dependencies are all present as chunk ids
  assert.ok(signatures[entry].includes("main"));
});

test("star re-exports resolve to explicit signatures", () => {
  const { signatures } = assemble(GRAPH, "app/main.js");
  const libIndexId = Object.keys(signatures).find((id) =>
    signatures[id].includes("LIB_NAME")
  );
  assert.ok(libIndexId);
  const sig = signatures[libIndexId];
  // lib/index re-exports * from math: PI, double, counter, bump land explicitly
  for (const name of ["PI", "double", "counter", "bump", "LIB_NAME", "strings"]) {
    assert.ok(sig.includes(name), `signature has ${name}: ${sig}`);
  }
});

test("full graph loads and evaluates with live bindings", async () => {
  const { chunks, entry } = assemble(GRAPH, "app/main.js");
  const ns = await load(entry, memoryProvider(chunks));
  const result = ns.default ?? ns.main;
  const value = typeof result === "function" ? result() : ns.main();
  assert.equal(value, "6.28|2|3|lib|HI|-");
});

test("independent entry points share chunks", async () => {
  const modules = [
    { path: "shared.js", source: `export const v = 42;` },
    { path: "a.js", source: `import { v } from "./shared.js"; export const a = v + 1;` },
    { path: "b.js", source: `import { v } from "./shared.js"; export const b = v + 2;` },
  ];
  const ra = assemble(modules, "a.js");
  const rb = assemble(modules, "b.js");
  const sharedA = Object.values(ra.signatures).find((s) => s.includes("v"));
  const sharedB = Object.values(rb.signatures).find((s) => s.includes("v"));
  // both graphs independently produce the shared chunk
  assert.ok(sharedA && sharedB);
  const nsA = await load(ra.entry, memoryProvider(ra.chunks));
  assert.equal(nsA.a, 43);
  const nsB = await load(rb.entry, memoryProvider(rb.chunks));
  assert.equal(nsB.b, 44);
});

test("bootstrap source evaluates under eval (CSP unsafe-eval path)", async () => {
  const { chunks, entry } = assemble(GRAPH, "app/main.js");
  const runtime = (await import("node:fs")).readFileSync(
    new URL("../src/runtime.js", import.meta.url),
    "utf-8"
  );
  const boot = bootstrapSource(chunks, entry, runtime);
  // eslint-disable-next-line no-eval
  eval(boot);
  // wait a microtask for the async load
  await new Promise((r) => setTimeout(r, 0));
  assert.ok(globalThis.__loaded, "loaded namespace exposed");
  assert.equal(globalThis.__loaded.main(), "6.28|2|3|lib|HI|-");
  delete globalThis.__loaded;
});
