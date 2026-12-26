// @prawna/repost unit tests: anchor reads (incl. pre-repost fallback),
// liveness planning and the repost transaction layout.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readAnchor, blobLiveness, staleIndices, BLOB_RETENTION_SECONDS } from "../src/index.js";

const word = (hex) => hex.replace(/^0x/, "").padStart(64, "0");

function fakeEth(anchor, hashes, locations, { legacy = false, blocks = [] } = {}) {
  return {
    async request({ method, params }) {
      assert.equal(method, "eth_call");
      const sel = params[0].data.slice(0, 10);
      if (sel === "0xf5d0996b") return "0x" + word(anchor); // blobAnchor()
      if (sel === "0x76c486b3") return "0x" + word("20") + word(hashes.length.toString(16)) + hashes.map(word).join(""); // blobHashes()
      if (sel === "0xceda4c9b") {
        // an older gateway: blobLocations() does not exist -> empty-data revert
        if (legacy) throw { code: 3, data: "0x", message: 'execution reverted, data: "0x"' };
        return "0x" + word("20") + word(locations.length.toString(16)) + locations.map((n) => word(n.toString(16))).join("");
      }
      if (sel === "0xbcbb9b51") return "0x" + word("20") + word(blocks.length.toString(16)) + blocks.map((n) => word(n.toString(16))).join("");
      throw new Error(`unexpected selector ${sel}`);
    },
  };
}

const H0 = "0x" + "11".repeat(32);
const H1 = "0x" + "22".repeat(32);
const ROOT = "0x" + "ab".repeat(32);

test("readAnchor: reads root, hashes and per-blob locations", async () => {
  const eth = fakeEth(ROOT, [H0, H1], [100, 250]);
  const a = await readAnchor({ eth, gateway: "0xgw" });
  assert.equal(a.root, ROOT);
  assert.deepEqual(a.hashes, [H0, H1]);
  assert.deepEqual(a.locations, [100, 250]);
});

test("readAnchor: falls back to blobBlocks() on a pre-repost gateway", async () => {
  const eth = fakeEth(ROOT, [H0], [999], { legacy: true, blocks: [42] });
  const a = await readAnchor({ eth, gateway: "0xgw" });
  assert.deepEqual(a.locations, [42]);
});

test("blobLiveness: computes expiry and staleness against the repost fraction", async () => {
  const now = 1_700_000_000;
  const provider = {
    async getBlock(n) {
      return { timestamp: n === 10 ? now - BLOB_RETENTION_SECONDS : now - 1000 };
    },
  };
  const anchor = { root: ROOT, hashes: [H0, H1], locations: [10, 20] };
  const live = await blobLiveness(anchor, { provider, now });
  assert.equal(live[0].stale, true, "an 18-day-old blob is stale");
  assert.equal(live[1].stale, false, "a fresh blob is not");
  assert.equal(live[0].expiresAt, now);
  assert.equal(await staleIndices(anchor, { provider, now }).then((x) => x.join(",")), "0");
});

test("blobLiveness: threshold is 2/3 of retention by default", async () => {
  const now = 1_700_000_000;
  const provider = {
    async getBlock() {
      return { timestamp: now - Math.floor((BLOB_RETENTION_SECONDS * 2) / 3) + 60 };
    },
  };
  const anchor = { root: ROOT, hashes: [H0], locations: [1] };
  const live = await blobLiveness(anchor, { provider, now });
  assert.equal(live[0].stale, false, "just under 2/3 is still fresh");
  const live2 = await blobLiveness(anchor, {
    provider: { getBlock: async () => ({ timestamp: now - Math.floor((BLOB_RETENTION_SECONDS * 2) / 3) }) },
    now,
  });
  assert.equal(live2[0].stale, true, "exactly at 2/3 is stale");
});

test("readAnchor: propagates a transport failure instead of falling back to blobBlocks()", async () => {
  const eth = {
    async request({ params }) {
      const sel = params[0].data.slice(0, 10);
      if (sel === "0xf5d0996b") return "0x" + word(ROOT);
      if (sel === "0x76c486b3") return "0x" + word("20") + word("1") + word(H0);
      if (sel === "0xceda4c9b") throw new Error("connect ECONNREFUSED");
      throw new Error(`unexpected selector ${sel}`);
    },
  };
  await assert.rejects(() => readAnchor({ eth, gateway: "0xgw" }), /ECONNREFUSED/);
});
