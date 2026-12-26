#!/usr/bin/env node
// @prawna/repost CLI — keep an EIP-4844 blob anchor alive.
//
//   blob-repost --gateway 0x... --rpc http://... --key 0x... \
//               [--beacon https://...] [--interval 3600] [--once]
//
// Prints the anchor's blob liveness, re-posts whatever is stale, and exits
// (or loops every --interval seconds with --watch). Permissionless: the key
// only pays blob gas, it does not need to be the gateway owner.

import { ethers } from "ethers";
import { loadKZG } from "kzg-wasm";
import { beaconBlobSource, rpcBlobSource, readAnchor, blobLiveness, repostOnce } from "./index.js";

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) out[key] = true;
    else {
      out[key] = next;
      i++;
    }
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));

if (args.help || !args.gateway || !args.rpc) {
  console.error(
    "usage: blob-repost --gateway <addr> --rpc <url> --key <pk> [--beacon <url>] [--interval <s>] [--watch] [--once]"
  );
  process.exit(args.help ? 0 : 2);
}

const provider = new ethers.JsonRpcProvider(args.rpc, undefined, { cacheTimeout: -1 });
const signer = args.key ? new ethers.Wallet(args.key, provider) : null;
if (!signer) {
  console.error("blob-repost: --key is required to re-post (reads are free)");
  process.exit(2);
}

const kzg = await loadKZG();
const eth = { request: (q) => provider.send(q.method, q.params) };

// blob source: a beacon node when --beacon is given, otherwise the local node
const blobSource = args.beacon ? beaconBlobSource({ beacon: args.beacon, rpc: provider }) : rpcBlobSource(provider);

const anchor = await readAnchor({ eth, gateway: args.gateway });
// one decision, one clock: pass an explicit `now` to blobLiveness and use the
// same instant for the countdown, so the printed "expires in" and the STALE
// flag can never disagree about what time it is.
const now = Math.floor(Date.now() / 1000);
const liveness = await blobLiveness(anchor, { provider, now });
for (const b of liveness) {
  const left = b.expiresAt - now;
  console.log(
    `blob ${b.index} ${b.hash.slice(0, 12)}... block ${b.locationBlock} ` +
      `expires in ${(left / 86400).toFixed(1)}d${b.stale ? " STALE" : ""}`
  );
}

async function tick() {
  const res = await repostOnce({
    gateway: args.gateway,
    signer,
    kzg,
    blobSource,
    liveness: { provider, retentionSeconds: args.retention ? Number(args.retention) : undefined },
  });
  if (res.indices.length === 0) console.log("nothing stale");
  else console.log(`reposted ${res.indices.join(",")} in ${res.txs.length} tx(s), gas ${res.gas}`);
}

if (args.watch) {
  const controller = new AbortController();
  process.on("SIGINT", () => controller.abort());
  await new Promise(async (resolve) => {
    controller.signal.addEventListener("abort", resolve);
    while (!controller.signal.aborted) {
      try {
        await tick();
      } catch (err) {
        console.error("repost failed:", err.message ?? err);
      }
      await new Promise((r) => setTimeout(r, Number(args.interval ?? 3600) * 1000));
    }
  });
} else {
  await tick();
}
