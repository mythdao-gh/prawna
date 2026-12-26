// @prawna/loader blob-gate tests: the frontend preflight (eth_call only).

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  checkBlobGate,
  assertBlobGate,
  gateTransactions,
  BlobGateError,
  SELECTOR,
  DEFAULT_MAX_AGE_BLOCKS,
} from "../src/blobgate.js";

const word = (v) => BigInt(v).toString(16).padStart(64, "0");

/** Fake EIP-1193 answering the BlobGate + anchor-source calls. */
function fakeEth({ anchor, locations, live, oldestAge, blobCount, head = 1000 }) {
  return {
    async request({ method, params }) {
      if (method === "eth_blockNumber") return "0x" + head.toString(16);
      assert.equal(method, "eth_call");
      const to = params[0].to.toLowerCase();
      const data = params[0].data;
      const sel = data.slice(0, 10);
      if (to === "0xgate") {
        if (sel === SELECTOR.liveness) {
          return "0x" + word(live ? 1 : 0) + word(oldestAge) + word(blobCount);
        }
        throw new Error(`unexpected gate selector ${sel}`);
      }
      if (to === "0xapp") {
        if (sel === SELECTOR.blobAnchor) return "0x" + (anchor && anchor !== "0" ? anchor.padStart(64, "0") : "0".repeat(64));
        if (sel === SELECTOR.blobLocations) {
          return "0x" + word(32) + word(locations.length) + locations.map((n) => word(n)).join("");
        }
        throw new Error(`unexpected app selector ${sel}`);
      }
      throw new Error(`unexpected call to ${to}`);
    },
  };
}

test("checkBlobGate: live anchor reports live with age and blob count", async () => {
  const eth = fakeEth({ anchor: "ab".repeat(32), locations: [900, 950], live: true, oldestAge: 100, blobCount: 2 });
  const res = await checkBlobGate(eth, "0xgate", "0xapp");
  assert.equal(res.live, true);
  assert.equal(res.oldestAgeBlocks, 100);
  assert.equal(res.blobCount, 2);
  assert.match(res.reason, /anchor live/);
});

test("checkBlobGate: stale anchor reports a stale reason", async () => {
  const eth = fakeEth({
    anchor: "ab".repeat(32),
    locations: [1, 2],
    live: false,
    oldestAge: DEFAULT_MAX_AGE_BLOCKS + 5,
    blobCount: 2,
  });
  const res = await checkBlobGate(eth, "0xgate", "0xapp");
  assert.equal(res.live, false);
  assert.match(res.reason, /stale/);
  assert.match(res.reason, /repost/);
});

test("checkBlobGate: an unanchored app is unanchored, not stale", async () => {
  const eth = fakeEth({ anchor: "0", locations: [], live: false, oldestAge: 0, blobCount: 0 });
  const res = await checkBlobGate(eth, "0xgate", "0xapp");
  assert.equal(res.live, false);
  assert.equal(res.anchor, null);
  assert.match(res.reason, /no blob anchor/);
});

test("checkBlobGate: a stricter client-side maxAge can refuse a live anchor", async () => {
  const eth = fakeEth({ anchor: "ab".repeat(32), locations: [900], live: true, oldestAge: 100, blobCount: 1, head: 1000 });
  const res = await checkBlobGate(eth, "0xgate", "0xapp", { maxAge: 50 });
  assert.equal(res.live, false, "age 100 > client maxAge 50");
});

test("assertBlobGate: throws BlobGateError with a code", async () => {
  const stale = fakeEth({ anchor: "ab".repeat(32), locations: [1], live: false, oldestAge: 70000, blobCount: 1 });
  await assert.rejects(
    () => assertBlobGate(stale, "0xgate", "0xapp"),
    (e) => e instanceof BlobGateError && e.code === "stale"
  );
  const none = fakeEth({ anchor: "0", locations: [], live: false, oldestAge: 0, blobCount: 0 });
  await assert.rejects(
    () => assertBlobGate(none, "0xgate", "0xapp"),
    (e) => e instanceof BlobGateError && e.code === "unanchored"
  );
});

test("gateTransactions: submits while live, refuses when stale", async () => {
  let sent = 0;
  const submit = async (tx) => {
    sent++;
    return tx;
  };
  const live = fakeEth({ anchor: "ab".repeat(32), locations: [990], live: true, oldestAge: 10, blobCount: 1 });
  const ok = gateTransactions({ eth: live, gate: "0xgate", app: "0xapp", submit });
  assert.deepEqual(await ok({ to: "0x1" }), { to: "0x1" });
  assert.equal(sent, 1);

  const stale = fakeEth({ anchor: "ab".repeat(32), locations: [1], live: false, oldestAge: 70000, blobCount: 1 });
  const blocked = gateTransactions({ eth: stale, gate: "0xgate", app: "0xapp", submit });
  await assert.rejects(() => blocked({ to: "0x2" }), (e) => e.code === "stale");
  assert.equal(sent, 1, "the submitter must not run when the gate refuses");
});

test("checkBlobGate: a DataRegistry-backed app (no direct anchor source) is supported", async () => {
  // The app does NOT expose blobAnchor()/blobLocations(); liveness() answers
  // live with blobCount 0 (the registry owns the horizon).
  const eth = {
    async request({ method, params }) {
      if (method === "eth_blockNumber") return "0x3e8";
      assert.equal(method, "eth_call");
      const to = params[0].to.toLowerCase();
      const sel = params[0].data.slice(0, 10);
      if (to === "0xapp") throw new Error("not a direct anchor source");
      if (to === "0xgate" && sel === SELECTOR.liveness) {
        return "0x" + word(1) + word(0) + word(0);
      }
      throw new Error(`unexpected ${to} ${sel}`);
    },
  };
  const res = await checkBlobGate(eth, "0xgate", "0xapp");
  assert.equal(res.live, true);
  assert.equal(res.anchor, null, "no direct anchor to report");
  assert.match(res.reason, /registry-backed/);
});

test("checkBlobGate: a registry-backed app whose commitment is unavailable is not live", async () => {
  const eth = {
    async request({ method, params }) {
      if (method === "eth_blockNumber") return "0x3e8";
      const to = params[0].to.toLowerCase();
      const sel = params[0].data.slice(0, 10);
      if (to === "0xapp") throw new Error("not a direct anchor source");
      if (to === "0xgate" && sel === SELECTOR.liveness) return "0x" + word(0) + word(0) + word(0);
      throw new Error(`unexpected ${to} ${sel}`);
    },
  };
  const res = await checkBlobGate(eth, "0xgate", "0xapp");
  assert.equal(res.live, false);
  assert.match(res.reason, /no live anchor/);
});

// Cross-repo ABI contract: corelay's Rust adapter pins the same four selectors
// as literals and asserts each against keccak(signature). If either side renames
// a function, both tables must move together — this test is the JS half.
test("SELECTOR table is the frozen cross-repo ABI", () => {
  // derived independently: keccak256("name(sig)")[0:4]
  const EXPECTED = {
    liveness: "0x489de77c",
    requireLive: "0x4ce5a06b",
    enforced: "0x3f553ed4",
    maxAgeOf: "0xff967d16",
  };
  for (const [name, sel] of Object.entries(EXPECTED)) {
    assert.equal(SELECTOR[name], sel, `selector for ${name} is frozen`);
    assert.match(sel, /^0x[0-9a-f]{8}$/);
  }
});

test("readGatePolicy: reads enforced + maxAgeOf, defaulting maxAge when zero", async () => {
  const eth = {
    async request({ method, params }) {
      assert.equal(method, "eth_call");
      const sel = params[0].data.slice(0, 10);
      if (sel === SELECTOR.enforced) return "0x" + word(1);
      if (sel === SELECTOR.maxAgeOf) return "0x" + word(0); // 0 = contract default
      throw new Error(`unexpected selector ${sel}`);
    },
  };
  const { readGatePolicy } = await import("../src/blobgate.js");
  const p = await readGatePolicy(eth, "0xgate", "0xapp");
  assert.equal(p.enforced, true);
  assert.equal(p.maxAge, DEFAULT_MAX_AGE_BLOCKS);
});
