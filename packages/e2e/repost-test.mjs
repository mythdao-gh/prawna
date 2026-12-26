// O-7 self-reposting e2e: keep an EIP-4844 blob payload alive.
//
// Publishes a payload as blobs, then re-posts them from a DIFFERENT account
// (the repost path is permissionless), checks that:
//   - the blob anchor and versioned hashes are unchanged (commitment-stable),
//   - the per-blob locations move to the repost block,
//   - the payload still loads through the fresh location,
//   - a repost carrying a non-anchored blob reverts on-chain.
//
// Run: node packages/e2e/repost-test.mjs

import { spawn } from "node:child_process";
import { ethers } from "ethers";
import { loadKZG } from "kzg-wasm";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { assemble } from "../loader/src/index.js";
import { loadFromBlobs, readBlobAnchor } from "../loader/src/runtime.js";
import { publishBlobPayload, anvilBlobSource } from "../publisher/src/index.js";
import { repostBlobs, repostOnce, readAnchor, rpcBlobSource } from "../repost/src/index.js";

const ANVIL_PORT = 18796;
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
  const owner = new ethers.Wallet(
    "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80",
    provider
  );
  // Anvil's account #1 — a stranger to the gateway (not the owner).
  const stranger = new ethers.Wallet(
    "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
    provider
  );

  const gw = compile("PrawnaGateway");
  const px = compile("PrawnaProxy");
  const logic = await new ethers.ContractFactory(gw.abi, gw.bytecode, owner).deploy();
  await logic.waitForDeployment();
  const initData = new ethers.Interface(gw.abi).encodeFunctionData("initialize", [
    await owner.getAddress(),
  ]);
  const proxy = await new ethers.ContractFactory(px.abi, px.bytecode, owner).deploy(
    await logic.getAddress(),
    initData
  );
  await proxy.waitForDeployment();
  const gatewayAddress = await proxy.getAddress();

  const graph = [
    { path: "src/values.js", source: `export const base = 40;` },
    { path: "src/entry.js", source: `import { base } from "./values.js";\nexport const answer = base + 2;` },
  ];
  const { chunks, entry } = assemble(graph, "src/entry.js");

  const kzg = await loadKZG();
  const published = await publishBlobPayload(chunks, entry, gatewayAddress, owner, kzg, { blobGasPrice: 1 });
  const publishBlock = Number((await provider.getBlock("latest")).number);

  const gwView = new ethers.Contract(
    gatewayAddress,
    [
      "function blobAnchor() view returns (bytes32)",
      "function blobHashes() view returns (bytes32[])",
      "function blobLocations() view returns (uint256[])",
    ],
    provider
  );
  const before = {
    root: (await gwView.blobAnchor()).toLowerCase(),
    hashes: (await gwView.blobHashes()).map((h) => h.toLowerCase()),
    locations: (await gwView.blobLocations()).map((n) => Number(n)),
  };
  console.log(`published ${published.blobCount} blob(s) at block ${publishBlock}, locations=${before.locations.join(",")}`);
  if (!before.locations.every((b) => b === publishBlock)) {
    throw new Error(`O-7 repost: expected every location at ${publishBlock}, got ${before.locations}`);
  }

  // the repost package reads the same anchor (via eth_call)
  const eth = { request: (q) => provider.send(q.method, q.params) };
  const anchor = await readAnchor({ eth, gateway: gatewayAddress });
  if (anchor.root !== before.root) throw new Error("repost: readAnchor root mismatch");

  // re-post from the STRANGER account — permissionless
  const source = rpcBlobSource(provider);
  const reposted = await repostBlobs({
    gateway: gatewayAddress,
    signer: stranger,
    kzg,
    blobSource: source,
    indices: [0],
    root: before.root,
    allHashes: before.hashes,
  });
  const repostBlock = Number((await provider.getBlock("latest")).number);
  console.log(`reposted index 0 from a stranger in block ${repostBlock}, txs=${reposted.txs.length}`);

  // anchor + hashes unchanged, location moved to the repost block
  const after = {
    root: (await gwView.blobAnchor()).toLowerCase(),
    hashes: (await gwView.blobHashes()).map((h) => h.toLowerCase()),
    locations: (await gwView.blobLocations()).map((n) => Number(n)),
  };
  if (after.root !== before.root) throw new Error("repost: root changed");
  if (after.hashes.join() !== before.hashes.join()) throw new Error("repost: hashes changed");
  if (after.locations[0] !== repostBlock) {
    throw new Error(`repost: location did not move (${after.locations[0]} != ${repostBlock})`);
  }
  console.log(`anchor unchanged, location moved to ${after.locations[0]}`);

  // still loads through the fresh location (loader passes locations to the source)
  const eth1193 = { request: (q) => provider.send(q.method, q.params) };
  const loaderAnchor = await readBlobAnchor(gatewayAddress, eth1193);
  if (loaderAnchor.locations[0] !== repostBlock) {
    throw new Error("repost: loader did not read the refreshed location");
  }
  const ns = await loadFromBlobs(entry, gatewayAddress, eth1193, anvilBlobSource(provider));
  if (ns.answer !== 42) throw new Error(`repost: post-repost load wrong (answer=${ns.answer})`);
  console.log(`post-repost load: answer=${ns.answer}`);

  // a repost carrying a non-anchored blob must revert on-chain
  let rejected = false;
  try {
    const bogus = new Uint8Array(131072);
    bogus[4095] = 9;
    const bogusSource = { async getBlob() { return bogus; } };
    await repostBlobs({
      gateway: gatewayAddress,
      signer: stranger,
      kzg,
      blobSource: bogusSource,
      indices: [0],
      root: before.root,
      allHashes: before.hashes,
    });
  } catch (err) {
    rejected = /revert|mismatch|blob hash/i.test(String(err.message ?? err));
    console.log(`unanchored repost rejected: ${rejected}`);
  }
  if (!rejected) throw new Error("repost: a non-anchored blob was accepted");

  // repostOnce with a fresh anchor is a no-op (nothing stale)
  const noop = await repostOnce({
    gateway: gatewayAddress,
    signer: stranger,
    kzg,
    blobSource: source,
    liveness: { provider, now: Math.floor(Date.now() / 1000) },
  });
  if (noop.txs.length !== 0) throw new Error("repostOnce: unexpectedly reposted a fresh blob");
  console.log("repostOnce: fresh anchor is a no-op");

  anvil.kill();
  console.log("\nREPOST PROOF OK");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
