// O-7 proof: EIP-4844 blob payloads on a local Anvil chain.
//
// Publishes a loader graph as blobs (manifest + chunks) with the gateway
// recording blobhash(i) from the publishing transaction, then loads the app
// back from the blobs, verifying the on-chain blob anchor and per-chunk
// sha384 before evaluation. Also measures the blob cost vs contract-code
// storage and rejects a tampered blob.
//
// Run: node packages/e2e/blob-test.mjs

import { spawn } from "node:child_process";
import { ethers } from "ethers";
import { loadKZG } from "kzg-wasm";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { assemble } from "../loader/src/index.js";
import { loadFromBlobs, loadFromBlobsVerified } from "../loader/src/runtime.js";
import {
  publishBlobPayload,
  anvilBlobSource,
  blobSidecarsFromPublish,
  BLOB_USABLE_BYTES,
} from "../publisher/src/index.js";

const ANVIL_PORT = 18795;
const RPC = `http://127.0.0.1:${ANVIL_PORT}`;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

function compile(contract) {
  const artifact = JSON.parse(
    readFileSync(path.join(__dirname, `../../contracts/out/${contract}.sol/${contract}.json`), "utf-8")
  );
  return { abi: artifact.abi, bytecode: artifact.bytecode.object };
}

async function waitForRpc(url, tries = 50) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_blockNumber", params: [] }),
      });
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("anvil did not start");
}

async function main() {
  const anvil = spawn("anvil", ["--port", String(ANVIL_PORT), "--silent"], { stdio: "ignore" });
  process.on("exit", () => anvil.kill());
  await waitForRpc(RPC);

  const provider = new ethers.JsonRpcProvider(RPC, undefined, { cacheTimeout: -1 });
  const signer = new ethers.Wallet(
    "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80",
    provider
  );

  // deploy gateway logic + proxy
  const gw = compile("PrawnaGateway");
  const px = compile("PrawnaProxy");
  const logic = await new ethers.ContractFactory(gw.abi, gw.bytecode, signer).deploy();
  await logic.waitForDeployment();
  const initData = new ethers.Interface(gw.abi).encodeFunctionData("initialize", [
    await signer.getAddress(),
  ]);
  const proxy = await new ethers.ContractFactory(px.abi, px.bytecode, signer).deploy(
    await logic.getAddress(),
    initData
  );
  await proxy.waitForDeployment();
  const gatewayAddress = await proxy.getAddress();
  console.log(`gateway at ${gatewayAddress}`);

  // a small app graph
  const graph = [
    { path: "src/values.js", source: `export const base = 40;\nexport function add(a, b) { return a + b; }` },
    { path: "src/entry.js", source: `import { base, add } from "./values.js";\nexport const answer = add(base, 2);\nexport function shout(s) { return s.toUpperCase(); }` },
  ];
  const { chunks, entry } = assemble(graph, "src/entry.js");
  console.log(`graph: ${Object.keys(chunks).length} chunks, entry ${entry}`);

  // KZG: kzg-wasm exposes string-in/string-out methods
  const kzg = await loadKZG();
  const kzgAdapter = {
    blobToKZGCommitment: (hex) => kzg.blobToKZGCommitment(hex),
    computeBlobKZGProof: (hex, commitment) => kzg.computeBlobKZGProof(hex, commitment),
  };

  // publish as blobs + anchor
  const published = await publishBlobPayload(chunks, entry, gatewayAddress, signer, kzgAdapter, {
    blobGasPrice: 1,
  });
  console.log(
    `published: ${published.blobCount} blob(s), ${published.payloadBytes} payload bytes, root ${published.root.slice(0, 18)}...`
  );
  console.log(`txs: ${published.txs.length}, gas: ${published.gas}`);

  // the gateway recorded the blob versioned hashes from blobhash(i)
  const gwView = new ethers.Contract(gatewayAddress, [
    "function blobAnchor() view returns (bytes32)",
    "function blobHashes() view returns (bytes32[])",
    "function blobBlocks() view returns (uint256[])",
  ], provider);
  const onChainAnchor = (await gwView.blobAnchor()).toLowerCase();
  const onChainHashes = (await gwView.blobHashes()).map((h) => h.toLowerCase());
  const onChainBlocks = (await gwView.blobBlocks()).map((b) => Number(b));
  console.log(`gateway anchor matches: ${onChainAnchor === published.root.toLowerCase()}`);
  console.log(`gateway blobHashes: ${onChainHashes.length}, blocks: ${onChainBlocks.length}`);

  // load the app back from the blobs through the runtime
  const eth1193 = { request: async ({ method, params }) => provider.send(method, params) };
  const blobSource = anvilBlobSource(provider);
  const ns = await loadFromBlobs(entry, gatewayAddress, eth1193, blobSource);
  console.log(`loadFromBlobs: answer=${ns.answer}, shout=${ns.shout("blob")}`);
  if (ns.answer !== 42 || ns.shout("blob") !== "BLOB") {
    throw new Error("O-7: blob-loaded app produced the wrong result");
  }

  // ---- in-EVM KZG verification (no zkVM): loadFromBlobsVerified calls
  // gateway.verifyBlob via eth_call, which runs the EIP-4844 blob-KZG check
  // with sha256 + mulmod + the 0x0a point-evaluation precompile.
  const sidecars = blobSidecarsFromPublish(published);
  const verifiedSource = anvilBlobSource(provider, sidecars);
  const verifiedNs = await loadFromBlobsVerified(entry, gatewayAddress, eth1193, verifiedSource);
  console.log(`loadFromBlobsVerified: answer=${verifiedNs.answer}, shout=${verifiedNs.shout("blob")}`);
  if (verifiedNs.answer !== 42 || verifiedNs.shout("blob") !== "BLOB") {
    throw new Error("O-7: verified blob-loaded app produced the wrong result");
  }

  // tamper: a sidecar with a bogus proof must fail the in-EVM KZG check
  const badSidecars = JSON.parse(JSON.stringify(sidecars));
  for (const k of Object.keys(badSidecars)) {
    const pr = badSidecars[k].proof;
    badSidecars[k].proof = pr.slice(0, -2) + ((parseInt(pr.slice(-2), 16) ^ 1).toString(16).padStart(2, "0"));
  }
  let kzgRejected = false;
  try {
    await loadFromBlobsVerified(entry, gatewayAddress, eth1193, anvilBlobSource(provider, badSidecars));
  } catch (err) {
    kzgRejected = /failed in-EVM KZG verification|reverted|execution reverted/i.test(String(err.message ?? err));
    console.log(`tampered blob proof rejected by EVM: ${kzgRejected} (${String(err.message ?? err).slice(0, 70)})`);
  }
  if (!kzgRejected) throw new Error("O-7: tampered blob proof was not rejected by the EVM");

  // measure the in-EVM verifyBlob gas for one blob (eth_estimateGas)
  const gwIface = new ethers.Interface([
    "function verifyBlob(bytes blob, bytes commitment, bytes proof) view returns (bytes32)",
  ]);
  const blob0 = await anvilBlobSource(provider).getBlob(onChainHashes[0]);
  const sc0 = sidecars[onChainHashes[0]];
  const verifyGas = await provider.estimateGas({
    from: await signer.getAddress(),
    to: gatewayAddress,
    data: gwIface.encodeFunctionData("verifyBlob", [blob0, sc0.commitment, sc0.proof]),
  });
  console.log(`in-EVM verifyBlob gas (1 blob): ${verifyGas.toString()}`);

  // tamper #1: flip a byte in the chunk area (after the manifest) — the
  // manifest root still matches the chain anchor, so the per-chunk sha384
  // check must catch it
  const chunkTamper = {
    async getBlob(vh, ctx) {
      const blob = await blobSource.getBlob(vh, ctx);
      const copy = new Uint8Array(blob);
      // the payload's last chunk ends near the end of the blob: flip the
      // last data byte of the payload region (byte (payloadBytes-1) maps to
      // element ((payloadBytes-1)/31)*32 + 1 + (payloadBytes-1)%31)
      const i = published.payloadBytes - 2;
      const idx = Math.floor(i / 31) * 32 + 1 + (i % 31);
      copy[idx] ^= 0xff;
      return copy;
    },
  };
  let rejected = false;
  try {
    await loadFromBlobs(entry, gatewayAddress, eth1193, chunkTamper);
  } catch (err) {
    rejected = /failed sha384/.test(err.message);
    console.log(`tampered chunk rejected: ${rejected} (${err.message.slice(0, 60)})`);
  }
  if (!rejected) throw new Error("O-7: tampered chunk was not rejected");

  // tamper #2: alter a manifest byte while keeping it valid JSON — swap one
  // base64 char inside an integrity string; sha256(manifest) must no longer
  // match the on-chain blob anchor
  const payloadView = new Uint8Array(await blobSource.getBlob(onChainHashes[0], { blocks: onChainBlocks }));
  // find the start of the integrity value in the decoded payload bytes
  const rawBytes = new Uint8Array(published.payloadBytes);
  {
    let pos = 0;
    for (const blob of [payloadView]) {
      for (let e = 0; e < 4096 && pos < rawBytes.length; e++) {
        rawBytes.set(blob.subarray(e * 32 + 1, e * 32 + 32), pos);
        pos += 31;
      }
    }
  }
  const text = new TextDecoder().decode(rawBytes);
  // manifest JSON begins at payload offset 12 (after magic + u32 length)
  const mlen = new DataView(rawBytes.buffer, rawBytes.byteOffset, rawBytes.byteLength).getUint32(8, false);
  const manifestText = text.slice(12, 12 + mlen);
  const marker = "sha384-";
  const mIdx = manifestText.indexOf(marker);
  if (mIdx < 0) throw new Error("O-7: manifest has no integrity string");
  let tweakAt = mIdx + marker.length;
  while (manifestText[tweakAt] === "A") tweakAt++;
  const swappedManifest = manifestText.slice(0, tweakAt) + "A" + manifestText.slice(tweakAt + 1);
  JSON.parse(swappedManifest); // must remain valid JSON
  const swappedFull = text.slice(0, 12) + swappedManifest + text.slice(12 + mlen);
  const swappedBytes = new TextEncoder().encode(swappedFull);
  const tamperSet = new Set();
  for (let i = 0; i < swappedBytes.length; i++) {
    if (swappedBytes[i] !== rawBytes[i]) tamperSet.add(i);
  }
  const manifestTamper = {
    async getBlob(vh, ctx) {
      const blob = await blobSource.getBlob(vh, ctx);
      const copy = new Uint8Array(blob);
      for (const i of tamperSet) {
        const idx = Math.floor(i / 31) * 32 + 1 + (i % 31);
        copy[idx] = swappedBytes[i];
      }
      return copy;
    },
  };
  let anchorRejected = false;
  try {
    await loadFromBlobs(entry, gatewayAddress, eth1193, manifestTamper);
  } catch (err) {
    anchorRejected = /anchor mismatch|bad blob payload/.test(err.message);
    console.log(`tampered manifest rejected: ${anchorRejected} (${err.message.slice(0, 60)})`);
  }
  if (!anchorRejected) throw new Error("O-7: tampered manifest was not rejected");

  // multi-blob / multi-tx: a payload bigger than one tx's blob budget must
  // split across setBlobAnchor + extendBlobAnchor txs and still load
  {
    const bigModules = [];
    for (let i = 0; i < 60; i++) {
      const prev = i > 0 ? `import { v as p } from "./m${i - 1}.js";\n` : "";
      const use = i > 0 ? " + p" : "";
      bigModules.push({
        path: `src/m${i}.js`,
        source: `${prev}export const v = ${i}${use};\nexport const big = "${"y".repeat(14000)}";`,
      });
    }
    const { chunks: bigChunks, entry: bigEntry } = assemble(bigModules, "src/m59.js");
    // one blob holds 126976 usable bytes: this is 7 blobs > perTx 6 -> 2 txs
    const big = await publishBlobPayload(bigChunks, bigEntry, gatewayAddress, signer, kzgAdapter, {
      blobsPerTx: 6,
      blobGasPrice: 1,
    });
    console.log(`multi-blob: ${big.blobCount} blob(s) in ${big.txs.length} tx(s), ${big.payloadBytes} payload bytes`);
    if (big.blobCount <= 6 || big.txs.length !== 2) {
      throw new Error(`O-7: expected >6 blobs across 2 txs, got ${big.blobCount}/${big.txs.length}`);
    }
    const bigBlocks = (await gwView.blobBlocks()).map((b) => Number(b));
    if (bigBlocks.length !== 2) throw new Error("O-7: extendBlobAnchor did not record the follow-up block");
    // load the last chunk's namespace through the blob path: the graph is
    // just the flat map, so any chunk id can be the entry
    const bigNs = await loadFromBlobs(bigEntry, gatewayAddress, eth1193, blobSource);
    const expected = (60 * 59) / 2; // 0 + 1 + ... + 59 chained through the graph
    if (bigNs.v !== expected) {
      throw new Error(`O-7: multi-blob graph value wrong: ${bigNs.v} != ${expected}`);
    }
    console.log(`multi-blob: loaded entry ${bigEntry} from blobs, v=${bigNs.v}`);
  }

  // cost comparison: blob bytes vs contract-code bytes at the pinned fee
  const payloadBytes = published.payloadBytes;
  const blobsNeeded = Math.ceil(payloadBytes / BLOB_USABLE_BYTES);
  const blobGas = blobsNeeded * 131072;
  const blobCostEth = (blobGas * 1) / 1e18; // blob gas price 1 wei on base/local
  console.log(
    `cost: ${blobsNeeded} blob(s) = ${blobGas} blob-gas = ${blobCostEth} ETH at 1 wei/blob-gas vs ` +
      `${payloadBytes} bytes of code = ${payloadBytes * 209} gas`
  );

  anvil.kill();
  console.log("\nBLOB PROOF OK");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
