// @prawna/repost — keep EIP-4844 blob payloads alive.
//
// EIP-4844 blobs are pruned by consensus nodes after ~18 days
// (MIN_EPOCHS_FOR_BLOB_SIDECARS_REQUESTS = 4096 epochs). Anything that points
// at blob bytes (an on-chain anchor, a manifest, a data-availability app) has
// to re-post those blobs before they expire.
//
// The blob commitment is a deterministic function of the blob content, so
// re-posting the SAME bytes yields the SAME versioned hash: the anchor never
// changes, only where the fresh copy lives. This package is generic: it works
// with any anchor contract that exposes a "blob anchor" (root + versioned
// hashes + per-blob locations) and a `repostBlobs(root, indices)` entry point.
// PrawnaGateway is the reference implementation; another repo can implement
// the same 3 view functions + 1 write function, or pass a custom adapter.

import { ethers } from "ethers";

/**
 * True ONLY for an execution revert with EMPTY data — what a node returns for a
 * call to a selector the contract does not implement (`"0x"`, no revert). Used
 * to detect a pre-repost gateway that lacks `blobLocations()`. Everything else
 * (transport failure, custom-error revert, bare "execution reverted") must
 * propagate: treating those as "no such getter" would silently fall back to
 * stale data on a dead RPC.
 */
function isMissingSelector(err) {
  if (err && typeof err === "object" && typeof err.data === "string") {
    if (err.data.toLowerCase() === "0x") return true;
  }
  const text =
    typeof err === "string"
      ? err
      : [err?.data, err?.message, err?.error?.data, err?.error?.message]
          .filter((x) => typeof x === "string")
          .join(" ");
  return /data:\s*"0x"/i.test(text);
}

/// Default ABI: the blob-anchor seam (matches PrawnaGateway's O-7 surface).
export const ANCHOR_ABI = [
  "function blobAnchor() view returns (bytes32)",
  "function blobHashes() view returns (bytes32[])",
  "function blobLocations() view returns (uint256[])",
  "function blobBlocks() view returns (uint256[])",
  "function repostBlobs(bytes32 root, uint256[] indices)",
];

/// EIP-4844 mainnet blob retention: 4096 epochs × 32 slots × 12 s.
export const BLOB_RETENTION_SECONDS = 4096 * 32 * 12; // 1,572,864 s ≈ 18.2 days
/// Default safety margin: re-post once the oldest copy is past 2/3 of its life.
export const DEFAULT_REPOST_FRACTION = 2 / 3;

// ---------------------------------------------------------------------------
// Reading the anchor
// ---------------------------------------------------------------------------

/**
 * Read the blob-anchor state from a gateway (or any contract exposing the
 * seam). Tolerates an older contract without `blobLocations()` by falling
 * back to `blobBlocks()`.
 *
 * @param {{ eth: { request: Function }, gateway: string, abi?: any[] }} opts
 * @returns {Promise<{root: string, hashes: string[], locations: number[]}>}
 */
export async function readAnchor({ eth, gateway, abi = ANCHOR_ABI }) {
  const iface = new ethers.Interface(abi);
  const call = async (fn) => {
    const data = iface.encodeFunctionData(fn, []);
    const res = await eth.request({ method: "eth_call", params: [{ to: gateway, data }, "latest"] });
    return iface.decodeFunctionResult(fn, res);
  };
  const [root] = await call("blobAnchor");
  const [hashes] = await call("blobHashes");
  let locations;
  try {
    [locations] = await call("blobLocations");
  } catch (err) {
    // only a missing selector means "older gateway, no per-blob locations"
    if (!isMissingSelector(err)) throw err;
    [locations] = await call("blobBlocks"); // older gateway: one block per tx
  }
  return {
    root: String(root).toLowerCase(),
    hashes: hashes.map((h) => h.toLowerCase()),
    locations: [...locations].map((n) => Number(n)),
  };
}

// ---------------------------------------------------------------------------
// Liveness planning
// ---------------------------------------------------------------------------

/**
 * Per-blob liveness for an anchor: when each blob's current copy was mined and
 * when it will be pruned. `expiresAt` is a wall-clock unix time derived from
 * the location block's timestamp; `stale` says whether it is past the repost
 * threshold (default: 2/3 of the retention window).
 *
 * @param {{root: string, hashes: string[], locations: number[]}} anchor from readAnchor()
 * @param {{ provider: any, retentionSeconds?: number, fraction?: number, now?: number }} opts
 * @returns {Promise<Array<{index: number, hash: string, locationBlock: number,
 *   minedAt: number, expiresAt: number, stale: boolean}>>}
 */
export async function blobLiveness(anchor, opts) {
  const { provider } = opts;
  const retention = opts.retentionSeconds ?? BLOB_RETENTION_SECONDS;
  const fraction = opts.fraction ?? DEFAULT_REPOST_FRACTION;
  const now = opts.now ?? Math.floor(Date.now() / 1000);
  const times = new Map();
  const out = [];
  for (let i = 0; i < anchor.hashes.length; i++) {
    const blockNumber = anchor.locations[i] ?? 0;
    let minedAt = times.get(blockNumber);
    if (minedAt === undefined) {
      const block = await provider.getBlock(blockNumber);
      minedAt = block ? Number(block.timestamp) : 0;
      times.set(blockNumber, minedAt);
    }
    const expiresAt = minedAt + retention;
    out.push({
      index: i,
      hash: anchor.hashes[i],
      locationBlock: blockNumber,
      minedAt,
      expiresAt,
      stale: now >= minedAt + retention * fraction,
    });
  }
  return out;
}

/**
 * Indices of blobs that should be re-posted now.
 *
 * @param {{root: string, hashes: string[], locations: number[]}} anchor
 * @param {{ provider: any, retentionSeconds?: number, fraction?: number, now?: number }} opts
 * @returns {Promise<number[]>} ascending blob indices needing a repost
 */
export async function staleIndices(anchor, opts) {
  const live = await blobLiveness(anchor, opts);
  return live.filter((b) => b.stale).map((b) => b.index);
}

// ---------------------------------------------------------------------------
// Re-posting
// ---------------------------------------------------------------------------

/**
 * Re-post the selected blobs of an anchor so they survive pruning.
 *
 * Fetches each blob's bytes (with a blob source — a beacon node, a local node,
 * any store), re-sends the IDENTICAL bytes in a type-3 transaction (same
 * content ⇒ same versioned hash ⇒ the anchor is untouched) and calls
 * `repostBlobs(root, indices)` so the contract records the new location block.
 *
 * Permissionless by construction: the contract requires each `blobhash(k)`
 * to equal the anchored `blobHashes[indices[k]]`, so a caller cannot register
 * a block that does not genuinely carry the committed blob — the tx reverts
 * otherwise. Anybody can run this; no owner key is needed.
 *
 * @param {object} args
 * @param {string} args.gateway anchor contract address
 * @param {ethers.Signer} args.signer pays blob gas (need not be the owner)
 * @param {{ blobToKZGCommitment: Function, computeBlobKZGProof: Function } | any} args.kzg
 *   kzg-wasm instance (hex-in/hex-out) or an ethers-shaped KzgLibrary
 * @param {{ getBlob(hash: string, ctx?: object): Promise<Uint8Array|string> }} args.blobSource
 *   supplies the original bytes for a versioned hash
 * @param {number[]} [args.indices] blob indices to re-post (default: stale ones)
 * @param {{ provider: any, retentionSeconds?: number, fraction?: number, now?: number }} [args.liveness]
 *   passed to staleIndices() when `indices` is omitted
 * @param {string[]} [args.allHashes] all anchored hashes, used to fetch the
 *   blobs a repost transaction must carry when `indices` reorders them
 * @param {string} [args.root] anchor root (read if omitted)
 * @param {{ blobsPerTx?: number, maxFeePerBlobGas?: bigint, gasLimit?: number }} [args.tx]
 * @returns {Promise<{root: string, indices: number[], txs: string[], gas: string}>}
 */
export async function repostBlobs(args) {
  const { gateway, signer, blobSource } = args;
  const kzg = toEthersKzg(args.kzg);
  const provider = signer.provider;
  const iface = new ethers.Interface(args.abi ?? ANCHOR_ABI);

  let root = args.root;
  let indices = args.indices;
  let hashes = args.allHashes;
  if (!root || !indices || !hashes) {
    const anchor = await readAnchor({
      eth: { request: (q) => provider.send(q.method, q.params) },
      gateway,
      abi: args.abi,
    });
    root ??= anchor.root;
    indices ??= await staleIndices(anchor, { provider, ...(args.liveness ?? {}) });
    hashes ??= anchor.hashes;
  }
  if (indices.length === 0) return { root, indices, txs: [], gas: "0" };

  const perTx = args.tx?.blobsPerTx ?? 6;
  const owner = await signer.getAddress();
  let nonce = await provider.getTransactionCount(owner, "pending");
  const fee = await provider.getFeeData();
  const blobGasPrice = args.tx?.maxFeePerBlobGas ?? 1n;

  const txs = [];
  let totalGas = 0n;
  for (let i = 0; i < indices.length; i += perTx) {
    const slice = indices.slice(i, i + perTx);
    // the tx carries the SAME blob bytes for each selected index, in order:
    // blobhash(k) of this tx == blobHashes[slice[k]].
    const blobs = [];
    for (const idx of slice) {
      const raw = await blobSource.getBlob(hashes[idx], { trace: true });
      blobs.push(typeof raw === "string" ? ethers.getBytes(raw) : raw);
    }
    const data = iface.encodeFunctionData("repostBlobs", [root, slice]);
    const tx = await signer.sendTransaction({
      to: gateway,
      data,
      type: 3,
      blobs,
      kzg,
      maxFeePerBlobGas: blobGasPrice,
      maxFeePerGas: fee.maxFeePerGas ? fee.maxFeePerGas * 2n : 2000000000n,
      maxPriorityFeePerGas: fee.maxPriorityFeePerGas ? fee.maxPriorityFeePerGas : 1n,
      gasLimit: args.tx?.gasLimit ?? 500000n,
      nonce: nonce++,
    });
    const rc = await tx.wait();
    totalGas += rc.gasUsed;
    txs.push(tx.hash);
  }
  return { root, indices, txs, gas: totalGas.toString() };
}

/**
 * Check the anchor and re-post whatever is stale. Safe to call on a timer:
 * returns `{reposted: 0}` when everything is still fresh.
 */
export async function repostOnce(args) {
  const provider = args.signer.provider;
  const anchor = await readAnchor({
    eth: { request: (q) => provider.send(q.method, q.params) },
    gateway: args.gateway,
    abi: args.abi,
  });
  const indices = await staleIndices(anchor, { provider, ...(args.liveness ?? {}) });
  if (indices.length === 0) return { root: anchor.root, indices: [], txs: [], gas: "0" };
  return repostBlobs({
    ...args,
    root: anchor.root,
    allHashes: anchor.hashes,
    indices,
  });
}

/**
 * Keep an anchor alive on a timer. Calls `repostOnce` every `intervalSeconds`
 * until `signal` aborts. Errors are reported via `onError` and do not stop the
 * loop (a flaky RPC should not kill a reposter).
 *
 * @returns {Promise<void>} resolves when aborted
 */
export async function watchReposts(args) {
  const intervalMs = (args.intervalSeconds ?? 3600) * 1000;
  const signal = args.signal;
  while (!signal?.aborted) {
    try {
      await repostOnce(args);
    } catch (err) {
      if (args.onError) args.onError(err);
    }
    await new Promise((resolve) => {
      const t = setTimeout(resolve, intervalMs);
      signal?.addEventListener("abort", () => {
        clearTimeout(t);
        resolve(undefined);
      }, { once: true });
    });
  }
}

// ---------------------------------------------------------------------------
// Blob sources (generic: any repo can supply its own getBlob)
// ---------------------------------------------------------------------------

/**
 * Beacon node → blob bytes, by versioned hash, for a set of block numbers.
 * Computes the beacon slot from the block timestamp and indexes the slot's
 * blob sidecars by `0x01 || sha256(kzg_commitment)[1:]`.
 *
 * @param {{ beacon?: string, rpc: any, genesisTime?: number, secondsPerSlot?: number }} opts
 */
export function beaconBlobSource({
  beacon = "https://ethereum-beacon-api.publicnode.com",
  rpc,
  genesisTime = 1606824023,
  secondsPerSlot = 12,
} = {}) {
  const cache = new Map(); // slot -> Map(versionedHash -> blob hex)
  async function sidecarsForSlot(slot) {
    if (cache.has(slot)) return cache.get(slot);
    const res = await fetch(`${beacon}/eth/v1/beacon/blob_sidecars/${slot}`);
    if (!res.ok) throw new Error(`repost: beacon sidecars ${res.status} for slot ${slot}`);
    const { data } = await res.json();
    const map = new Map();
    for (const sc of data ?? []) {
      const commitment = ethers.getBytes(sc.kzg_commitment);
      const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", commitment));
      const vh = new Uint8Array(32);
      vh[0] = 0x01;
      vh.set(digest.subarray(1), 1);
      map.set(ethers.hexlify(vh), { blob: sc.blob, commitment: sc.kzg_commitment, proof: sc.kzg_proof });
    }
    cache.set(slot, map);
    return map;
  }
  // block number -> slot, resolved lazily from the RPC
  const slotOf = async (blockNumber) => {
    const block = await rpc.getBlock(blockNumber);
    if (!block) throw new Error(`repost: no block ${blockNumber}`);
    return Math.floor((Number(block.timestamp) - genesisTime) / secondsPerSlot);
  };
  return {
    /** @param {string} versionedHash @param {{ blocks?: number[] }} ctx */
    async getBlobSidecar(versionedHash, ctx = {}) {
      for (const blockNumber of ctx.locations ?? ctx.blocks ?? []) {
        const map = await sidecarsForSlot(await slotOf(blockNumber));
        const hit = map.get(versionedHash.toLowerCase());
        if (hit) return hit;
      }
      throw new Error(`repost: blob ${versionedHash} not found in blocks ${(ctx.blocks ?? []).join(",")}`);
    },
    async getBlob(versionedHash, ctx = {}) {
      const hit = await this.getBlobSidecar(versionedHash, ctx);
      if (!hit.blob) throw new Error(`repost: sidecar for ${versionedHash} has no blob`);
      return ethers.getBytes(hit.blob.startsWith("0x") ? hit.blob : `0x${hit.blob}`);
    },
  };
}

/**
 * JSON-RPC node blob source (local Anvil / devnet): `anvil_getBlobByHash`.
 * Only useful where the node keeps blobs; real networks prune them.
 */
export function rpcBlobSource(provider) {
  return {
    async getBlob(versionedHash) {
      const hex = await provider.send("anvil_getBlobByHash", [versionedHash]);
      if (!hex || hex === "0x") throw new Error(`repost: blob ${versionedHash} not available`);
      return ethers.getBytes(hex);
    },
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Accept kzg-wasm (hex-in/hex-out) or an ethers KzgLibrary (bytes-in/out). */
function toEthersKzg(kzg) {
  if (!kzg) throw new Error("repost: kzg library required");
  // kzg-wasm takes/returns hex strings (and throws on a Uint8Array);
  // ethers' KzgLibrary takes/returns Uint8Array. Probe with hex.
  const zero = new Uint8Array(131072);
  let hexShaped = false;
  try {
    const probe = kzg.blobToKZGCommitment(ethers.hexlify(zero));
    hexShaped = typeof probe === "string";
  } catch {
    hexShaped = false;
  }
  if (!hexShaped) return kzg;
  return {
    blobToKzgCommitment: (b) => ethers.getBytes(kzg.blobToKZGCommitment(ethers.hexlify(b))),
    computeBlobKzgProof: (b, c) =>
      ethers.getBytes(kzg.computeBlobKZGProof(ethers.hexlify(b), ethers.hexlify(c))),
  };
}
