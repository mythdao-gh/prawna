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
/// What a node returns for a selector the contract does not implement: a revert
/// with EMPTY data. Only this shape may be read as "no such getter".
const emptyRevert = () => ({
  code: 3,
  message: 'execution reverted, data: "0x"',
  data: "0x",
});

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
      if (to === "0xapp") throw emptyRevert();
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
      if (to === "0xapp") throw emptyRevert();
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

// Cross-repo revert decoding: corelay decodes the same two custom errors from
// the revert text; a refusal must name the same thing on both ends.
test("decodeBlobGateError: decodes NoAnchor and StaleAnchor from raw data or RPC text", async () => {
  const { decodeBlobGateError, ERROR_SELECTOR } = await import("../src/blobgate.js");
  assert.equal(ERROR_SELECTOR.NoAnchor, "0xf3980b48");
  assert.equal(ERROR_SELECTOR.StaleAnchor, "0x261c1361");

  const addr = "a11ce00000000000000000000000000000000000";
  // NoAnchor(address)
  const noAnchor = "0xf3980b48" + addr.padStart(64, "0");
  const d1 = decodeBlobGateError(noAnchor);
  assert.equal(d1.name, "NoAnchor");
  assert.equal(d1.app, "0x" + addr);
  // from an RPC error message with a data: field (the shape alloy surfaces)
  const d2 = decodeBlobGateError(`execution reverted, data: "${noAnchor}"`);
  assert.equal(d2.name, "NoAnchor");
  // StaleAnchor(address,uint256,uint256)
  const stale =
    "0x261c1361" +
    addr.padStart(64, "0") +
    (5).toString(16).padStart(64, "0") +
    (65536).toString(16).padStart(64, "0");
  // the text form carries the selector reliably but not the ABI args
  const d3 = decodeBlobGateError(`execution reverted: custom error 0x261c1361: 0x${addr}..., 5, 65536`);
  assert.equal(d3.name, "StaleAnchor");
  assert.equal(d3.oldest, undefined, "text form has no ABI args (matches corelay)");
  const d4 = decodeBlobGateError({ data: stale, message: "reverted" });
  assert.equal(d4.name, "StaleAnchor");
  // any other revert is NOT mislabelled as a gate refusal
  assert.equal(decodeBlobGateError("0xdeadbeef"), null);
  assert.equal(decodeBlobGateError("some unrelated error"), null);
});

// The narrow rule (corelay's bug, mirrored): only an empty-data revert means
// "this app is not a direct anchor source". Everything else must propagate —
// a transport failure or a real revert must not be swallowed by a diagnostics
// read and turned into a "registry-backed app" story.
test("checkBlobGate: a transport failure propagates (not swallowed)", async () => {
  const eth = {
    async request({ method, params }) {
      if (method === "eth_blockNumber") return "0x3e8";
      const to = params[0].to.toLowerCase();
      if (to === "0xapp") throw new Error("connect ECONNREFUSED 127.0.0.1:8545");
      throw new Error("unreachable");
    },
  };
  await assert.rejects(() => checkBlobGate(eth, "0xgate", "0xapp"), /ECONNREFUSED/);
});

test("checkBlobGate: a custom-error revert on the anchor read propagates", async () => {
  const eth = {
    async request({ method, params }) {
      if (method === "eth_blockNumber") return "0x3e8";
      const to = params[0].to.toLowerCase();
      if (to === "0xapp") {
        // a revert WITH data is a real failure, not a missing selector
        throw { code: 3, message: "execution reverted", data: "0xf3980b48" + "00".repeat(32) };
      }
      throw new Error("unreachable");
    },
  };
  await assert.rejects(() => checkBlobGate(eth, "0xgate", "0xapp"));
});

test("checkBlobGate: a bare 'execution reverted' with no data field propagates", async () => {
  const eth = {
    async request({ method, params }) {
      if (method === "eth_blockNumber") return "0x3e8";
      if (params[0].to.toLowerCase() === "0xapp") throw new Error("execution reverted");
      throw new Error("unreachable");
    },
  };
  await assert.rejects(() => checkBlobGate(eth, "0xgate", "0xapp"));
});

test("isMissingSelectorRevert: only empty-data reverts qualify", async () => {
  const { isMissingSelectorRevert } = await import("../src/blobgate.js");
  assert.equal(isMissingSelectorRevert({ data: "0x", message: 'execution reverted, data: "0x"' }), true);
  assert.equal(isMissingSelectorRevert('execution reverted, data: "0x"'), true);
  assert.equal(isMissingSelectorRevert({ data: "0xf3980b48", message: "execution reverted" }), false);
  assert.equal(isMissingSelectorRevert(new Error("connect ECONNREFUSED")), false);
  assert.equal(isMissingSelectorRevert(new Error("execution reverted")), false);
  assert.equal(isMissingSelectorRevert(null), false);
});

// Second wire shape (corelay's finding): an address with NO CODE answers
// eth_call SUCCESSFULLY with zero-length data ("0x") — it never reverts, so it
// never reaches the missing-selector catch. It must be a hard error, not a
// plausible-looking "no anchor" result.
test("checkBlobGate: a codeless app address is a hard error, not 'no anchor'", async () => {
  const eth = {
    async request({ method, params }) {
      if (method === "eth_blockNumber") return "0x3e8";
      if (params[0].to.toLowerCase() === "0xapp") return "0x"; // codeless: success, empty
      throw new Error("unreachable");
    },
  };
  await assert.rejects(
    () => checkBlobGate(eth, "0xgate", "0xapp"),
    /returned 0 bytes|no code|deployed/
  );
});

test("readAnchor: a codeless app address throws instead of returning an empty anchor", async () => {
  const { readAnchor } = await import("../src/blobgate.js");
  const eth = {
    async request() {
      return "0x";
    },
  };
  await assert.rejects(() => readAnchor(eth, "0xapp"), /returned 0 bytes/);
});

test("checkBlobGate: a codeless GATE address also errors (decodeTuple3 guards it)", async () => {
  const eth = {
    async request({ method, params }) {
      if (method === "eth_blockNumber") return "0x3e8";
      if (params[0].to.toLowerCase() === "0xapp") return "0x"; // codeless app too
      if (params[0].to.toLowerCase() === "0xgate") return "0x";
      throw new Error("unreachable");
    },
  };
  await assert.rejects(() => checkBlobGate(eth, "0xgate", "0xapp"));
});

test("requireReturnData: rejects short and malformed returns", async () => {
  const { requireReturnData } = await import("../src/blobgate.js");
  assert.throws(() => requireReturnData("0x", 32, "x"), /returned 0 bytes/);
  assert.throws(() => requireReturnData("0x1234", 32, "x"), /returned 2 bytes/);
  assert.throws(() => requireReturnData("not-hex", 32, "x"), /bad eth_call result/);
  const ok = "0x" + "ab".repeat(32);
  assert.equal(requireReturnData(ok, 32, "x"), ok);
});

// Third shape in the family: a SHORT but non-empty return. requireReturnData
// catches it on the array/tuple decoders, but two reads bypassed it. Both now
// guard their own reads rather than relying on a neighbouring decode to throw.
test("readGatePolicy: a 16-byte word is an error, not a silently-truncated policy", async () => {
  const { readGatePolicy } = await import("../src/blobgate.js");
  const short16 = "0x" + "00".repeat(15) + "10";
  const eth = { request: async () => short16 };
  await assert.rejects(() => readGatePolicy(eth, "0xgate", "0xapp"), /returned 16 bytes/);
});

test("readAnchor: blobAnchor() is guarded for its own reason (not by decode ordering)", async () => {
  const { readAnchor } = await import("../src/blobgate.js");
  const short16 = "0x" + "00".repeat(15) + "10";
  // every read answers the same short word — blobAnchor() must fail itself
  const eth = { request: async () => short16 };
  await assert.rejects(() => readAnchor(eth, "0xapp"), /blobAnchor\(\) returned 16 bytes/);
});

test("readGatePolicy: a zero-length success is an error", async () => {
  const { readGatePolicy } = await import("../src/blobgate.js");
  const eth = { request: async () => "0x" };
  await assert.rejects(() => readGatePolicy(eth, "0xgate", "0xapp"), /returned 0 bytes/);
});

test("checkBlobGate: malformed eth_blockNumber is an error when a client maxAge is used", async () => {
  // the client-side maxAge path reads eth_blockNumber, a hex QUANTITY (which
  // may legitimately be short) — but it must still be non-empty hex
  const eth = {
    async request({ method, params }) {
      if (method === "eth_blockNumber") return "0x";
      const sel = params[0].data.slice(0, 10);
      if (sel === SELECTOR.blobAnchor) return "0x" + word("0x" + "ab".repeat(32));
      if (sel === SELECTOR.blobLocations) return "0x" + word(32) + word(1) + word(100);
      if (sel === SELECTOR.liveness) return "0x" + word(1) + word(100) + word(1);
      throw new Error(`unexpected ${sel}`);
    },
  };
  await assert.rejects(
    () => checkBlobGate(eth, "0xgate", "0xapp", { maxAge: 50 }),
    /bad eth_blockNumber/
  );
});

test("chainProviderFromConfig: a zero-length fetch(bytes32) return is an error, not an empty chunk", async () => {
  const { chainProviderFromConfig } = await import("../src/runtime.js");
  const eth = { async request() { return "0x"; } };
  const provider = chainProviderFromConfig("0xgateway", eth);
  await assert.rejects(() => provider.fetch("mabc"), /returned 0 bytes|deployed/);
});

test("chainProviderFromConfig: a short fetch(bytes32) return is an error, not a truncated chunk", async () => {
  const { chainProviderFromConfig } = await import("../src/runtime.js");
  const short16 = "0x" + "00".repeat(15) + "10";
  const eth = { async request() { return short16; } };
  const provider = chainProviderFromConfig("0xgateway", eth);
  await assert.rejects(() => provider.fetch("mabc"), /returned 16 bytes/);
});

// Sixth shape: a void function's success return ("0x") is byte-identical to a
// codeless address's return, so `requireLive`-style calls need an explicit
// eth_getCode check — no length check can separate "passed" from "no code".
test("preflightRequireLive: a codeless gate is a hard error, not a pass", async () => {
  const { preflightRequireLive } = await import("../src/blobgate.js");
  const eth = {
    async request({ method }) {
      if (method === "eth_getCode") return "0x"; // codeless
      if (method === "eth_call") return "0x"; // void success, identical bytes
      throw new Error(`unexpected ${method}`);
    },
  };
  await assert.rejects(
    () => preflightRequireLive(eth, "0xgate", "0xapp"),
    (e) => e instanceof BlobGateError && e.code === "no-code" && /no contract code at 0xgate/.test(e.message)
  );
});

/// An eth fake for preflightRequireLive: contract code for the gate (and
/// optionally the app), plus the enforced(app) word. `onRequireLive` decides
/// what the void requireLive call does.
function preflightEth({ gateCode = "0x6080", appCode = "0x6080", enforced = true, onRequireLive } = {}) {
  return {
    async request({ method, params }) {
      if (method === "eth_getCode") {
        return params[0] === "0xgate" ? gateCode : appCode;
      }
      if (method === "eth_call") {
        const sel = params[0].data.slice(0, 10);
        if (sel === SELECTOR.enforced) return "0x" + word(enforced ? 1 : 0);
        if (sel === SELECTOR.requireLive) {
          if (onRequireLive) return onRequireLive();
          return "0x";
        }
      }
      throw new Error(`unexpected ${method} ${params?.[0]?.data ?? ""}`);
    },
  };
}

test("preflightRequireLive: a codeless anchor app is an error when the gate enforces it", async () => {
  const { preflightRequireLive } = await import("../src/blobgate.js");
  const eth = preflightEth({ appCode: "0x", enforced: true });
  await assert.rejects(
    () => preflightRequireLive(eth, "0xgate", "0xapp"),
    (e) => e.code === "no-code" && /anchor app/.test(e.message)
  );
});

// The false-refusal case: `requireLive` returns early on !enforced[app] without
// touching `app`, so a PARKED group (gate set, not enforced, app zero) is a
// legitimate deployment. The preflight must not require the app's code then.
test("preflightRequireLive: a parked group (not enforced, codeless/zero app) PASSES", async () => {
  const { preflightRequireLive } = await import("../src/blobgate.js");
  const eth = preflightEth({ appCode: "0x", enforced: false });
  const res = await preflightRequireLive(eth, "0xgate", "0x0000000000000000000000000000000000000000");
  assert.equal(res.live, true);
});

test("preflightRequireLive: a codeless gate is still rejected even when not enforced", async () => {
  const { preflightRequireLive } = await import("../src/blobgate.js");
  const eth = preflightEth({ gateCode: "0x", enforced: false });
  await assert.rejects(
    () => preflightRequireLive(eth, "0xgate", "0xapp"),
    (e) => e.code === "no-code" && /gate/.test(e.message)
  );
});

test("preflightRequireLive: a revert maps to the same wording as the on-chain error", async () => {
  const { preflightRequireLive } = await import("../src/blobgate.js");
  const addr = "a11ce00000000000000000000000000000000000";
  const noAnchor = { code: 3, data: "0xf3980b48" + addr.padStart(64, "0"), message: "execution reverted" };
  const eth = preflightEth({ onRequireLive: () => { throw noAnchor; } });
  await assert.rejects(
    () => preflightRequireLive(eth, "0xgate", "0xapp"),
    (e) => e.code === "unanchored" && /BlobGate\.NoAnchor/.test(e.message)
  );

  const staleBody = "0x261c1361" + "aa".repeat(20).padStart(64, "0") +
    (5).toString(16).padStart(64, "0") + (65536).toString(16).padStart(64, "0");
  const eth2 = preflightEth({ onRequireLive: () => { throw { code: 3, data: staleBody, message: "execution reverted" }; } });
  await assert.rejects(
    () => preflightRequireLive(eth2, "0xgate", "0xapp"),
    (e) => e.code === "stale" && /oldest blob location 5, max 65536/.test(e.message) && /StaleAnchor/.test(e.message)
  );
});

test("preflightRequireLive: a passing call returns live:true", async () => {
  const { preflightRequireLive } = await import("../src/blobgate.js");
  const res = await preflightRequireLive(preflightEth(), "0xgate", "0xapp");
  assert.equal(res.live, true);
});

// Asymmetric-default audit (the "does the default push in the conservative
// direction?" test): a caller's stricter maxAge must NOT be silently skipped
// when the app has no per-blob locations (a registry-backed anchor) — that
// would hand back the gate's looser answer for a bound the caller asked for.
test("checkBlobGate: a client maxAge is refused when the app reports no blob locations", async () => {
  const eth = {
    async request({ method, params }) {
      if (method === "eth_blockNumber") return "0x3e8";
      const to = params[0].to.toLowerCase();
      const sel = params[0].data.slice(0, 10);
      if (to === "0xapp") throw emptyRevert(); // registry-backed: no direct anchor
      if (to === "0xgate" && sel === SELECTOR.liveness) return "0x" + word(1) + word(0) + word(0);
      throw new Error(`unexpected ${to} ${sel}`);
    },
  };
  await assert.rejects(
    () => checkBlobGate(eth, "0xgate", "0xapp", { maxAge: 50 }),
    /maxAge 50 requested but the app reports no blob locations/
  );
});

// "Ignored parameter" family, prawna instance: a pinned blockTag must be used
// for the age computation too, not just for the state reads. Mixing a read at
// block N with an age against `latest` is the same mistake as a dropped clock.
test("checkBlobGate: a pinned blockTag is honoured for the age computation", async () => {
  const PINNED = 500;
  // every read must carry the pinned tag; eth_blockNumber must not be used
  const eth2 = {
    async request({ method, params }) {
      if (method === "eth_blockNumber") throw new Error("must not use eth_blockNumber for a pinned tag");
      if (method === "eth_getCode") return "0x";
      const tag = params[1];
      assert.equal(tag, PINNED, "every read uses the pinned tag");
      const sel = params[0].data.slice(0, 10);
      if (sel === SELECTOR.blobAnchor) return "0x" + word("0x" + "ab".repeat(32));
      if (sel === SELECTOR.blobLocations) return "0x" + word(32) + word(1) + word(490); // age 10 at block 500
      if (sel === SELECTOR.liveness) return "0x" + word(1) + word(10) + word(1);
      throw new Error(`unexpected ${sel}`);
    },
  };
  const res = await checkBlobGate(eth2, "0xgate", "0xapp", { blockTag: PINNED, maxAge: 100 });
  assert.equal(res.live, true, "age 10 at the pinned block 500 <= maxAge 100");
});

// Regression: the fetch(bytes32) size check required 32 bytes MORE than the
// ABI return actually contains (64 head + padded data), so every real fetch
// failed with "need 1504" for a 1472-byte return. The exact ABI size must
// pass; one byte short must fail.
test("chainProviderFromConfig: an exact-size fetch(bytes32) return decodes", async () => {
  const { chainProviderFromConfig } = await import("../src/runtime.js");
  const body = "hello"; // 5 bytes -> padded to 32
  const word = (n) => n.toString(16).padStart(64, "0");
  const hex = "0x" + word(32) + word(body.length) + Buffer.from(body).toString("hex").padEnd(64, "0");
  const eth = { async request() { return hex; } };
  const provider = chainProviderFromConfig("0xgateway", eth);
  assert.equal(await provider.fetch("mabc"), body);
});

test("chainProviderFromConfig: a fetch(bytes32) return one word short is an error", async () => {
  const { chainProviderFromConfig } = await import("../src/runtime.js");
  const word = (n) => n.toString(16).padStart(64, "0");
  // declares 5 bytes but omits the data word
  const hex = "0x" + word(32) + word(5);
  const eth = { async request() { return hex; } };
  const provider = chainProviderFromConfig("0xgateway", eth);
  await assert.rejects(() => provider.fetch("mabc"), /returned 64 bytes/);
});
