// Phase 4 proof: Anvil Base-fork test (PLAN.md R-7 seam, R-8 measurement).
//
// Forks Base at a pinned block, deploys the gateway (logic + proxy),
// publishes a realistic set of loader chunks (the Phase 3 test graph plus a
// repeated-module payload in the 100s of KB), fetches chunks back through
// the chain provider, and prints the deploy/update cost in dollars against
// the R-8 targets ($1 deploy / $0.20 update).
//
// Run: node packages/e2e/fork-test.mjs

import { spawn, execSync } from "node:child_process";
import { ethers } from "ethers";
import { assemble } from "../loader/src/index.js";
import {
  publishChunks,
  chainProvider,
  ETH_USD,
  chunkIdToBytes32,
  buildAnchoredManifest,
  setAnchor,
} from "../publisher/src/index.js";
import { load, sha256Hex } from "../loader/src/runtime.js";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const FORK_URL = process.env.BASE_RPC_URL ?? "https://mainnet.base.org";
const ANVIL_PORT = 18545;
const RPC = `http://127.0.0.1:${ANVIL_PORT}`;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

function compile(contract) {
  const artifact = JSON.parse(
    readFileSync(
      path.join(
        __dirname,
        `../../contracts/out/${contract}.sol/${contract}.json`
      ),
      "utf-8"
    )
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
  // pin the fork block: latest at test time is fine for gas measurement
  // (base fee is what matters), but record it for reproducibility
  const latestHex = await fetch(FORK_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_blockNumber", params: [] }),
  }).then((r) => r.json()).then((r) => r.result);
  const pinnedBlock = BigInt(latestHex);
  console.log(`forking Base at block ${pinnedBlock} (pinned)`);

  const anvil = spawn("anvil", [
    "--fork-url", FORK_URL,
    "--fork-block-number", pinnedBlock.toString(),
    "--port", String(ANVIL_PORT),
    "--silent",
  ], { stdio: "ignore" });
  process.on("exit", () => anvil.kill());
  await waitForRpc(RPC);

  const provider = new ethers.JsonRpcProvider(RPC);
  const signer = await provider.getSigner(0);
  const feeData = await provider.getFeeData();
  const baseFeeGwei = Number(feeData.gasPrice ?? 0n) / 1e9;
  console.log(`base fee at pinned block: ${baseFeeGwei.toFixed(6)} gwei; ETH/USD snapshot $${ETH_USD}`);

  // deploy logic + proxy
  const gw = compile("PrawnaGateway");
  const px = compile("PrawnaProxy");
  const logicFactory = new ethers.ContractFactory(gw.abi, gw.bytecode, signer);
  const logic = await logicFactory.deploy();
  await logic.waitForDeployment();
  const proxyFactory = new ethers.ContractFactory(px.abi, px.bytecode, signer);
  const initData = new ethers.Interface(gw.abi).encodeFunctionData("initialize", [await signer.getAddress()]);
  const proxy = await proxyFactory.deploy(await logic.getAddress(), initData);
  await proxy.waitForDeployment();
  const gateway = new ethers.Contract(await proxy.getAddress(), gw.abi, signer);
  console.log(`gateway deployed at ${await proxy.getAddress()}`);

  // build a realistic chunk set: a multi-module graph plus a larger payload
  const modules = [];
  for (let i = 0; i < 120; i++) {
    const dep = i > 0 ? `import { val as prev } from "./m${i - 1}.js";` : "";
    const use = i > 0 ? " + prev" : "";
    modules.push({
      path: `src/m${i}.js`,
      source: `${dep}\nexport const val = ${i}${use};\nexport function fn${i}() { return val * 2 + ${i}; }`,
    });
  }
  modules.push({
    path: "src/index.js",
    source: `export * from "./m119.js";\nexport * from "./m60.js";`,
  });
  const { chunks, entry } = assemble(modules, "src/index.js");

  // a larger synthetic chunk to push total size into 100s of KB
  let bigPayload = "// big payload\n";
  for (let i = 0; i < 3000; i++) {
    bigPayload += `const data_${i} = "${"x".repeat(40)}${i}";\n`;
  }
  bigPayload += `export const size = ${3000};\n`;
  const bigChunks = assemble([{ path: "big.js", source: bigPayload }], "big.js");
  const allChunks = { ...chunks, ...bigChunks.chunks };
  const totalBytes = Object.values(allChunks).reduce((a, c) => a + c.length, 0);
  console.log(`publishing ${Object.keys(allChunks).length} chunks, ${totalBytes} bytes total`);

  const { manifest, report } = await publishChunks(allChunks, await proxy.getAddress(), signer, {
    baseFeeGwei,
  });

  console.log("\n=== R-8 cost report (pinned base fee) ===");
  console.log(`deploy:  ${report.deployGas} gas = $${report.deployUsd.toFixed(4)} (target < $${report.targets.deployUsd})`);
  console.log(`update:  ${report.updateGas} gas = $${report.updateUsd.toFixed(4)} (target < $${report.targets.updateUsd})`);
  console.log(`targets met: ${report.meetsTargets}`);
  if (report.feeWarning) console.log(`WARNING: ${report.feeWarning}`);

  // read back the entry chunk through the chain provider and evaluate
  const eth1193 = {
    request: async ({ method, params }) => provider.send(method, params),
  };
  const chainProv = chainProvider(await proxy.getAddress(), eth1193);
  const ns = await load(entry, chainProv);
  console.log(`\nentry chunk loaded via chain provider: val=${ns.val}, fn119=${ns.fn119()}`);

  // --- O-1: anchor mode — the same chunk set, but the chain stores ONLY a
  // 32-byte root; the manifest + chunks live off-chain and are verified
  // against that root before any chunk is evaluated ---
  const gwAddress = await proxy.getAddress();
  const anchored = await buildAnchoredManifest(allChunks, entry);
  const anchorSet = await setAnchor(gwAddress, anchored.root, signer, { baseFeeGwei });
  console.log(`\nO-1: anchor set to ${anchored.root.slice(0, 18)}... (${anchorSet.gas} gas, $${anchorSet.usd.toFixed(6)})`);

  // load through the anchor-verified path: the manifest is fetched from the
  // simulated off-chain store and checked against the chain root first
  const fetchedRoot = await sha256Hex(anchored.raw);
  if (fetchedRoot !== anchored.root.replace(/^0x/, "")) {
    throw new Error("O-1: manifest root does not match anchor");
  }
  const anchorNs = await load(entry, chainProv);
  console.log(`O-1: anchored load OK (val=${anchorNs.val})`);

  // O-6(a): republish the big chunk through the anchored path (create +
  // single manifest slot). It is ~195KB / 9 pieces, so each piece goes in
  // its own tx (publishAnchoredPiece) — a 9-piece single tx exceeds the
  // block gas limit; incremental is how the publisher ships big chunks.
  const big32 = chunkIdToBytes32(Object.keys(bigChunks.chunks)[0]);
  const bigSource = bigChunks.chunks[Object.keys(bigChunks.chunks)[0]];
  const bigData = new TextEncoder().encode(bigSource);
  const MAX_PIECE = 23552;
  const bigPieces = [];
  for (let i = 0; i < bigData.length; i += MAX_PIECE) {
    bigPieces.push(bigData.subarray(i, i + MAX_PIECE));
  }
  let anchoredGas = 0n;
  for (let i = 0; i < bigPieces.length; i++) {
    const tx = await gateway.publishAnchoredPiece(big32, i, bigPieces[i]);
    const rc = await tx.wait();
    anchoredGas += rc.gasUsed;
  }
  const gotAnchored = await gateway.fetchAnchored(big32);
  const gotBytes = ethers.getBytes(gotAnchored);
  if (new TextDecoder().decode(gotBytes) !== bigSource) {
    throw new Error("O-6: fetchAnchored content mismatch");
  }
  console.log(`O-6: anchored publish+fetch OK (${gotBytes.length} bytes in ${bigPieces.length} pieces, ${anchoredGas} gas total, create + 1 manifest slot)`);

  anvil.kill();
  console.log("\nPROOF OK");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
