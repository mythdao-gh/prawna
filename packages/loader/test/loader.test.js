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

// ---------------------------------------------------------------------------
// O-7: blob payload loading. The chain stores a 32-byte blob anchor plus the
// blob versioned hashes; the payload (manifest + chunks) is in blobs and is
// verified before evaluation. Unit test with a fake eth + blob source.
// ---------------------------------------------------------------------------

import { loadFromBlobs, decodeBlobPayloadBytes } from "../src/runtime.js";

test("O-7: loadFromBlobs verifies anchor and per-chunk sha384", async () => {
  const graph = [
    { path: "lib/a.js", source: `export const a = 7;` },
    { path: "lib/b.js", source: `import { a } from "./a.js";\nexport const b = a * 3;` },
  ];
  const { chunks, entry } = assemble(graph, "lib/b.js");

  // build the anchor manifest exactly like the publisher
  const manifest = { format: "prawna-anchor-1", entry, chunks: {} };
  for (const [id, source] of Object.entries(chunks)) {
    const d = await crypto.subtle.digest("SHA-384", new TextEncoder().encode(source));
    manifest.chunks[id] = {
      bytes: new TextEncoder().encode(source).length,
      integrity: "sha384-" + Buffer.from(new Uint8Array(d)).toString("base64"),
    };
  }
  const manifestRaw = new TextEncoder().encode(JSON.stringify(manifest));
  const rootDigest = await crypto.subtle.digest("SHA-256", manifestRaw);
  const root = "0x" + [...new Uint8Array(rootDigest)].map((b) => b.toString(16).padStart(2, "0")).join("");

  // build the payload stream: magic + u32 len + manifest + chunk sources
  const ids = Object.keys(chunks).sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
  const header = new Uint8Array(12);
  header.set(new TextEncoder().encode("PRAWNAB1"), 0);
  new DataView(header.buffer).setUint32(8, manifestRaw.length, false);
  const parts = [header, manifestRaw, ...ids.map((id) => new TextEncoder().encode(chunks[id]))];
  const payload = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let off = 0;
  for (const p of parts) { payload.set(p, off); off += p.length; }

  // encode into blobs (31 data bytes per 32-byte field element)
  const blobCount = Math.max(1, Math.ceil(payload.length / 126976));
  const blobs = [];
  let pos = 0;
  for (let b = 0; b < blobCount; b++) {
    const blob = new Uint8Array(131072);
    for (let e = 0; e < 4096 && pos < payload.length; e++) {
      const take = Math.min(31, payload.length - pos);
      blob.set(payload.subarray(pos, pos + take), e * 32 + 1);
      pos += take;
    }
    blobs.push(blob);
  }
  const hashes = blobs.map((_, i) => "0x01" + i.toString(16).padStart(62, "0"));

  // fake eth provider: responds to the three view calls with ABI-encoded data
  const word = (hex) => hex.replace(/^0x/, "").padStart(64, "0");
  const encBytes32 = (h) => "0x" + word(h);
  const encArray = (arr) => {
    let out = word("20") + word(arr.length.toString(16));
    for (const v of arr) out += word(v);
    return "0x" + out;
  };
  const eth = {
    async request({ method, params }) {
      if (method !== "eth_call") throw new Error("unexpected method");
      const sel = params[0].data.slice(0, 10);
      if (sel === "0xf5d0996b") return encBytes32(root); // blobAnchor()
      if (sel === "0x76c486b3") return encArray(hashes); // blobHashes()
      if (sel === "0xbcbb9b51") return encArray(["1", "2"]); // blobBlocks()
      if (sel === "0xceda4c9b") return encArray(["7", "8"]); // blobLocations()
      if (sel === "0xd3fb73b4") throw new Error("unexpected anchor() call");
      throw new Error(`unexpected selector ${sel}`);
    },
  };
  let calls = 0;
  let lastCtx = null;
  const blobSource = {
    async getBlob(h, ctx) {
      calls++;
      lastCtx = ctx;
      return blobs[hashes.indexOf(h)];
    },
  };

  const ns = await loadFromBlobs(entry, "0xgateway", eth, blobSource);
  assert.equal(ns.b, 21, "blob-loaded app computes the right value");
  assert.equal(calls, blobCount, "every blob was fetched once");
  // O-7 self-reposting: the loader hands the per-blob locations (refreshable
  // by repostBlobs) to the source, alongside the publishing blocks.
  assert.deepEqual(lastCtx.locations, [7, 8]);

  // tamper a chunk byte: sha384 must reject
  const badChunk = {
    async getBlob(h) {
      const blob = new Uint8Array(blobs[hashes.indexOf(h)]);
      // flip the last payload data byte (inside the last chunk)
      const i = payload.length - 2;
      blob[Math.floor(i / 31) * 32 + 1 + (i % 31)] ^= 0xff;
      return blob;
    },
  };
  await assert.rejects(
    () => loadFromBlobs(entry, "0xgateway", eth, badChunk),
    /failed sha384/
  );

  // tamper the manifest: change one base64 char inside an integrity string
  // (JSON stays valid), so sha256(manifest) no longer matches the anchor
  const mtext = new TextDecoder().decode(manifestRaw);
  const at = mtext.indexOf("sha384-") + "sha384-".length;
  const flipped = (mtext[at] === "A" ? "B" : "A").charCodeAt(0);
  const badManifest = {
    async getBlob(h) {
      const blob = new Uint8Array(blobs[hashes.indexOf(h)]);
      const i = 12 + at;
      const idx = Math.floor(i / 31) * 32 + 1 + (i % 31);
      blob[idx] = flipped;
      return blob;
    },
  };
  const res = await assertRejectsOrAnchor(entry, eth, badManifest);
  assert.ok(res, "tampered manifest rejected");

  // a wrong entry id is rejected too
  await assert.rejects(
    () => loadFromBlobs("not-the-entry", "0xgateway", eth, blobSource),
    /entry .* != requested/
  );

  // decodeBlobPayloadBytes rejects a wrong magic
  assert.throws(
    () => decodeBlobPayloadBytes(new TextEncoder().encode("XXXXXXXX" + "\0".repeat(8))),
    /bad blob payload magic/
  );
});

async function assertRejectsOrAnchor(entry, eth, blobSource) {
  try {
    await loadFromBlobs(entry, "0xgateway", eth, blobSource);
    return false;
  } catch (err) {
    return /anchor mismatch|bad blob payload|failed sha384/.test(err.message);
  }
}

test("O-7 repost: readBlobAnchor falls back to blobBlocks() on a pre-repost gateway", async () => {
  const { readBlobAnchor } = await import("../src/runtime.js");
  const word = (hex) => hex.replace(/^0x/, "").padStart(64, "0");
  const encArray = (arr) => "0x" + word("20") + word(arr.length.toString(16)) + arr.map(word).join("");
  const eth = {
    async request({ params }) {
      const sel = params[0].data.slice(0, 10);
      if (sel === "0xf5d0996b") return "0x" + word("ab".repeat(32)); // blobAnchor()
      if (sel === "0x76c486b3") return encArray(["01" + "11".repeat(31)]); // blobHashes()
      if (sel === "0xbcbb9b51") return encArray([(42).toString(16)]); // blobBlocks()
      // a pre-repost gateway: the selector does not exist, so the node answers
      // a revert with EMPTY data (not a plain error)
      if (sel === "0xceda4c9b") throw { code: 3, data: "0x", message: 'execution reverted, data: "0x"' }; // no blobLocations()
      throw new Error(`unexpected selector ${sel}`);
    },
  };
  const a = await readBlobAnchor("0xgateway", eth);
  assert.deepEqual(a.blocks, [42]);
  assert.deepEqual(a.locations, [42], "locations fall back to the publishing blocks");
});

test("O-7 repost: readBlobAnchor propagates a transport failure on blobLocations()", async () => {
  const { readBlobAnchor } = await import("../src/runtime.js");
  const word = (hex) => hex.replace(/^0x/, "").padStart(64, "0");
  const encArray = (arr) => "0x" + word("20") + word(arr.length.toString(16)) + arr.map(word).join("");
  const eth = {
    async request({ params }) {
      const sel = params[0].data.slice(0, 10);
      if (sel === "0xf5d0996b") return "0x" + word("ab".repeat(32));
      if (sel === "0x76c486b3") return encArray(["01" + "11".repeat(31)]);
      if (sel === "0xbcbb9b51") return encArray([(42).toString(16)]);
      if (sel === "0xceda4c9b") throw new Error("connect ECONNREFUSED");
      throw new Error(`unexpected selector ${sel}`);
    },
  };
  // a dead RPC must NOT be mistaken for "old gateway, fall back to blocks"
  await assert.rejects(() => readBlobAnchor("0xgateway", eth), /ECONNREFUSED/);
});

test("O-7: readBlobAnchor errors on a codeless gateway address (zero-length success)", async () => {
  const { readBlobAnchor } = await import("../src/runtime.js");
  const eth = { async request() { return "0x"; } };
  await assert.rejects(() => readBlobAnchor("0xgateway", eth), /returned 0 bytes|deployed/);
});
