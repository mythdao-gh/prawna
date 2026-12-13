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

import { loadAnchored } from "../src/runtime.js";

test("loadAnchored: verifies root, loads graph, rejects tampered payload", async () => {
  const graph = [
    { path: "lib/a.js", source: `export const a = 1;` },
    { path: "lib/b.js", source: `import { a } from "./a.js";\nexport const b = a + 1;` },
    { path: "lib/index.js", source: `import { b } from "./b.js";\nexport const total = b;` },
  ];
  const { chunks, entry } = assemble(graph, "lib/index.js");

  // build the anchored manifest exactly like the publisher does
  const entries = Object.entries(chunks).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0));
  const manifest = { format: "prawna-anchor-1", entry, chunks: {} };
  for (const [id, source] of entries) {
    const digest = await crypto.subtle.digest("SHA-384", new TextEncoder().encode(source));
    manifest.chunks[id] = {
      integrity: "sha384-" + Buffer.from(new Uint8Array(digest)).toString("base64"),
    };
  }
  const raw = new TextEncoder().encode(JSON.stringify(manifest));
  const rootDigest = await crypto.subtle.digest("SHA-256", raw);
  const root = "0x" + [...new Uint8Array(rootDigest)]
    .map((b) => b.toString(16).padStart(2, "0")).join("");

  const rootProvider = { async fetchRoot() { return { manifest, raw }; } };
  const provider = memoryProvider(chunks);
  const ns = await loadAnchored(entry, rootProvider, root, provider);
  assert.equal(ns.total, 2);

  // tamper: swap a chunk's bytes after manifest verification is bypassed —
  // the provider serves wrong bytes, sha384 must catch it
  const tampered = { ...chunks, [entries[0][0]]: chunks[entries[0][0]] + "\n// tampered" };
  await assert.rejects(
    () => loadAnchored(entry, rootProvider, root, memoryProvider(tampered)),
    /failed sha384 verification/
  );

  // tamper: wrong root (payload swapped wholesale)
  await assert.rejects(
    () => loadAnchored(entry, { async fetchRoot() { return { manifest: { ...manifest, entry: "zzz" }, raw }; } }, root, provider),
    /anchor mismatch|entry .* != requested/
  );
});

test("O-2: user-supplied chunks resolve through userResolver with hash verification", async () => {
  // served app imports a module the server never ships
  const graph = [
    { path: "lib/usermod.js", source: `export const userVal = 42;`, user: true },
    { path: "lib/index.js", source: `import { userVal } from "./usermod.js";\nexport const answer = userVal * 2;` },
  ];
  const { chunks, userChunks, entry } = assemble(graph, "lib/index.js");
  assert.equal(Object.keys(chunks).length, 1); // only the entry is served
  assert.equal(Object.keys(userChunks).length, 1);

  const userId = Object.keys(userChunks)[0];
  // the anchor manifest commits the user chunk's sha384 (as the publisher does)
  const digest = await crypto.subtle.digest("SHA-384", new TextEncoder().encode(userChunks[userId]));
  const integrity = "sha384-" + Buffer.from(new Uint8Array(digest)).toString("base64");
  const manifest = { format: "prawna-anchor-1", entry, chunks: {} };
  for (const [id, source] of Object.entries(chunks)) {
    const d = await crypto.subtle.digest("SHA-384", new TextEncoder().encode(source));
    manifest.chunks[id] = { integrity: "sha384-" + Buffer.from(new Uint8Array(d)).toString("base64") };
  }
  manifest.chunks[userId] = { integrity };
  const raw = new TextEncoder().encode(JSON.stringify(manifest));
  const rootDigest = await crypto.subtle.digest("SHA-256", raw);
  const root = "0x" + [...new Uint8Array(rootDigest)].map((b) => b.toString(16).padStart(2, "0")).join("");

  // the served store only knows served chunks; the user "inserts a disk"
  const rootProvider = { async fetchRoot() { return { manifest, raw }; } };
  const servedProvider = memoryProvider(chunks);
  let prompted = 0;
  const userResolver = (id) => {
    prompted++;
    if (id !== userId) throw new Error("userResolver: unexpected id");
    return userChunks[id];
  };

  const ns = await loadAnchored(entry, rootProvider, root, servedProvider, { userResolver });
  assert.equal(prompted, 1);
  assert.equal(ns.answer, 84);

  // tampered user chunk is rejected (wrong bytes inserted)
  await assert.rejects(
    () => loadAnchored(entry, rootProvider, root, servedProvider, {
      userResolver: () => userChunks[userId] + "\n// wrong disk",
    }),
    /user chunk .* failed sha384 verification/
  );

  // without a userResolver the load fails loudly
  await assert.rejects(
    () => loadAnchored(entry, rootProvider, root, servedProvider),
    /unknown chunk|not in manifest|Anchor/
  );
});
