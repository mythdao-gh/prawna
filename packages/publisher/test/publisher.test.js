// @prawna/publisher tests: the dist-directory IPFS publish path and the Kubo
// NDJSON parser. No live Kubo needed — fetch is stubbed.

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { parseKuboAddOutput, publishDistToIpfs } from "../src/index.js";

test("parseKuboAddOutput: takes the last Hash from Kubo NDJSON", () => {
  const out = [
    JSON.stringify({ Name: "site/index.html", Hash: "QmFile1", Size: "10" }),
    JSON.stringify({ Name: "site", Hash: "QmDirRoot", Size: "42" }),
  ].join("\n") + "\n";
  assert.equal(parseKuboAddOutput(out).Hash, "QmDirRoot");
});

test("parseKuboAddOutput: rejects non-NDJSON (e.g. a proxy error page)", () => {
  assert.throws(() => parseKuboAddOutput("<html>404</html>"), /not NDJSON/);
  assert.throws(() => parseKuboAddOutput(""), /no Hash/);
});

test("publishDistToIpfs (http): uploads every file byte-exact, returns the root CID", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "prawna-dist-"));
  await mkdir(path.join(dir, "sub"), { recursive: true });
  // a "zip" with bytes that must survive untouched (including 0x00 and 0xff)
  const zipBytes = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x00, 0xff, 0x7f, 0x80, 0x01]);
  await writeFile(path.join(dir, "index.html"), "<!doctype html>");
  await writeFile(path.join(dir, "sub", "ext.zip"), zipBytes);

  const seen = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    assert.match(String(url), /\/api\/v0\/add\?recursive=true&wrap-with-directory=true/);
    for (const [, value] of init.body.entries()) {
      if (typeof value === "object" && value.name) {
        seen.push({ name: value.name, bytes: Buffer.from(await value.arrayBuffer()) });
      }
    }
    return new Response(
      JSON.stringify({ Name: "dist", Hash: "bafyRootCID", Size: "1" }) + "\n",
      { status: 200 }
    );
  };
  try {
    const res = await publishDistToIpfs({
      dir,
      api: "http://kubo.local:5001/api/v0",
      gateway: "https://gw.example/ipfs",
    });
    assert.equal(res.cid, "bafyRootCID");
    assert.equal(res.url, "https://gw.example/ipfs/bafyRootCID");
    assert.deepEqual(res.files, ["index.html", "sub/ext.zip"], "sorted, recursive file list");
    const zip = seen.find((f) => f.name.endsWith("sub/ext.zip"));
    assert.deepEqual(zip.bytes, zipBytes, "zip bytes preserved exactly");
  } finally {
    globalThis.fetch = origFetch;
    await rm(dir, { recursive: true, force: true });
  }
});
