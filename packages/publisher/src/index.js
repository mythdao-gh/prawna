// The on-chain publisher (PLAN.md R-3/R-4): turns loader chunks into
// gateway publish transactions, and reports deploy/update cost in dollars
// against the R-8 targets (under $1 deploy, under $0.20 update on Base).
//
// Pricing (decision D-5): ETH/USD is snapshotted once at project start
// (recorded in PROGRESS.md); gas is priced at the pinned fork block's base
// fee, with a warning when the live fee deviates.

import { ethers } from "ethers";

/// ETH/USD snapshot, frozen 2026-12-01 (Coinbase spot). See PROGRESS.md.
export const ETH_USD = 1661.425;

/// Max piece payload under the 24KB contract code limit (24576 - STOP byte
/// - safety margin).
export const MAX_PIECE_BYTES = 23552;

const GATEWAY_ABI = [
  "function publish(bytes32 salt, bytes data) returns (address)",
  "function fetch(bytes32 id) view returns (bytes)",
  "function owner() view returns (address)",
];

/// The on-chain identifier scheme: loader chunk ids (fnv1a-64 hex, 64 bits)
/// are zero-padded into bytes32; piece salts are keccak256(id ++ index),
/// matching PrawnaGateway._pieceOf.
export function chunkIdToBytes32(id) {
  const hex = id.startsWith("m") ? id.slice(1) : id;
  return "0x" + hex.padStart(64, "0");
}

export function pieceSalt(chunkIdBytes32, index) {
  return ethers.keccak256(
    ethers.concat([chunkIdBytes32, ethers.zeroPadValue(ethers.toBeHex(index), 32)])
  );
}

/// Split a chunk's bytes into pieces (a chunk may exceed the code limit).
export function splitPieces(data) {
  const pieces = [];
  for (let i = 0; i < data.length; i += MAX_PIECE_BYTES) {
    pieces.push(data.subarray(i, i + MAX_PIECE_BYTES));
  }
  return pieces;
}

/**
 * Publish every chunk in `chunks` (a { id: source } map from the loader's
 * assemble) that is not already on-chain. Returns a publish manifest and a
 * gas report.
 *
 * @param {Record<string, string>} chunks
 * @param {string} gatewayAddress
 * @param {ethers.Signer} signer
 * @param {{ baseFeeGwei?: number }} opts — pinned base fee; live fee is read
 *   from the provider and a deviation warning is included in the report.
 */
export async function publishChunks(chunks, gatewayAddress, signer, opts = {}) {
  const gateway = new ethers.Contract(gatewayAddress, GATEWAY_ABI, signer);
  const provider = signer.provider;
  const manifest = {}; // chunkId -> [piece addresses]
  let totalGas = 0n;
  let updateGas = 0n; // only chunks that were not already on-chain
  let deployedBytes = 0;

  const feeData = await provider.getFeeData();
  const liveBaseFee = feeData.gasPrice ?? feeData.maxFeePerGas ?? 0n;
  const pinnedBaseFee = opts.baseFeeGwei
    ? BigInt(Math.round(opts.baseFeeGwei * 1e9))
    : liveBaseFee;

  for (const [id, source] of Object.entries(chunks)) {
    const data = new TextEncoder().encode(source);
    const id32 = chunkIdToBytes32(id);

    // skip chunks already fully published (update = changed chunks only)
    let already = false;
    try {
      const existing = await gateway.fetch(id32);
      if (ethers.getBytes(existing).length === data.length) already = true;
    } catch {
      /* unknown chunk */
    }

    const pieces = splitPieces(data);
    const addresses = [];
    let chunkGas = 0n;
    for (let i = 0; i < pieces.length; i++) {
      const salt = pieceSalt(id32, i);
      if (already) {
        addresses.push(await gateway.pieces?.(salt).catch(() => null));
        continue;
      }
      const tx = await gateway.publish(salt, pieces[i]);
      const receipt = await tx.wait();
      chunkGas += receipt.gasUsed;
      addresses.push(receipt.contractAddress ?? null);
    }
    manifest[id] = { pieces: pieces.length, addresses, gas: chunkGas.toString() };
    totalGas += chunkGas;
    if (!already) {
      updateGas += chunkGas;
      deployedBytes += data.length;
    }
  }

  const usd = (gas) => (Number(gas) * Number(pinnedBaseFee) * ETH_USD) / 1e18;
  const feeDeviation =
    liveBaseFee > 0n && pinnedBaseFee > 0n
      ? Math.abs(Number(liveBaseFee - pinnedBaseFee)) / Number(pinnedBaseFee)
      : 0;

  const report = {
    deployGas: totalGas.toString(),
    deployUsd: usd(totalGas),
    updateGas: updateGas.toString(),
    updateUsd: usd(updateGas),
    deployedBytes,
    pinnedBaseFeeGwei: Number(pinnedBaseFee) / 1e9,
    liveBaseFeeGwei: Number(liveBaseFee) / 1e9,
    feeDeviation,
    feeWarning:
      feeDeviation > 0.5
        ? `live base fee deviates ${(feeDeviation * 100).toFixed(0)}% from pinned`
        : null,
    // R-8 targets
    targets: { deployUsd: 1.0, updateUsd: 0.2 },
    meetsTargets: usd(totalGas) <= 1.0 && usd(updateGas) <= 0.2,
  };
  return { manifest, report };
}

/**
 * The chain provider for the loader: fetches chunks from the gateway via
 * eth_call (EIP-1193). `eth` is any EIP-1193 provider.
 */
export function chainProvider(gatewayAddress, eth) {
  const iface = new ethers.Interface(GATEWAY_ABI);
  return {
    async fetch(id) {
      const data = iface.encodeFunctionData("fetch", [chunkIdToBytes32(id)]);
      const result = await eth.request({
        method: "eth_call",
        params: [{ to: gatewayAddress, data }, "latest"],
      });
      const [bytes] = iface.decodeFunctionResult("fetch", result);
      return new TextDecoder().decode(ethers.getBytes(bytes));
    },
  };
}

// ---------------------------------------------------------------------------
// O-1: anchor path — payload off-chain (IPFS / user-supplied), only a 32-byte
// content root on-chain. Root = sha256(canonical manifest bytes); chunk
// integrity rides inside the verified manifest as sha384 strings.
// ---------------------------------------------------------------------------

/** ABI fragment for the anchor surface (publisher-side ethers usage). */
export const ANCHOR_ABI = [
  "function setAnchor(bytes32 root)",
  "function anchor() view returns (bytes32)",
  "function publishChunkAnchored(bytes32 id, bytes[] data)",
  "function fetchAnchored(bytes32 id) view returns (bytes)",
];

/**
 * Build the canonical anchored manifest for a chunk set. Chunk integrity is
 * sha384 of the exact published source; the manifest is the object the
 * loader fetches and verifies against the chain's 32-byte root.
 */
export async function buildAnchoredManifest(chunks, entry) {
  const entries = Object.entries(chunks).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const manifest = { format: "prawna-anchor-1", entry, chunks: {} };
  for (const [id, source] of entries) {
    const digest = await crypto.subtle.digest("SHA-384", new TextEncoder().encode(source));
    const integrity =
      "sha384-" + btoa(String.fromCharCode(...new Uint8Array(digest)));
    manifest.chunks[id] = { bytes: new TextEncoder().encode(source).length, integrity };
  }
  const raw = new TextEncoder().encode(JSON.stringify(manifest));
  const rootDigest = await crypto.subtle.digest("SHA-256", raw);
  const root = "0x" + [...new Uint8Array(rootDigest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return { manifest, raw, root };
}

/**
 * O-1 publish: set the anchor root (owner tx, ~46k gas). The chunk set
 * itself is pushed to IPFS by the caller (see packages/publisher README /
 * O-5); this commits only the root.
 */
export async function setAnchor(gatewayAddress, root, signer, opts = {}) {
  const gateway = new ethers.Contract(gatewayAddress, ANCHOR_ABI, signer);
  const tx = await gateway.setAnchor(root);
  const receipt = await tx.wait();
  return {
    root,
    gas: receipt.gasUsed.toString(),
    usd: (Number(receipt.gasUsed) * Number(opts.baseFeeGwei ?? 1.005) * 1e9 * ETH_USD) / 1e18,
  };
}

// ---------------------------------------------------------------------------
// O-5: distribution — push a chunk set (+ anchored manifest) to a
// content-addressed store. The loader is store-agnostic (self-verifying:
// chunk ids are content hashes, manifest carries sha384), so any uploader
// that can PUT a file works.
// ---------------------------------------------------------------------------

/**
 * Upload a chunk set and its anchored manifest.
 *
 * @param {object} args
 * @param {Record<string, string>} args.chunks served chunk sources ({ id: source })
 * @param {{ manifest: object, raw: Uint8Array, root: string }} args.anchored
 *   from buildAnchoredManifest
 * @param {(path: string, bytes: Uint8Array) => Promise<string>} args.upload
 *   transport: PUTs `bytes` at `path` and returns the store's base URL for
 *   the file. Provided by the deployment (Kubo HTTP API, pinning service,
 *   static host, ...). See deployIpfs in this file for the Kubo one.
 * @returns {{ baseUrl: string, paths: string[] }}
 */
export async function publishToStore({ chunks, anchored, upload }) {
  const paths = ["prawna-manifest.json"];
  await upload("prawna-manifest.json", anchored.raw);
  for (const [id, source] of Object.entries(chunks)) {
    const p = `chunks/${id}.js`;
    paths.push(p);
    await upload(p, new TextEncoder().encode(source));
  }
  // the manifest is the anchor root's dereferencer: baseUrl + manifest.json
  // must be fetchable; the root itself is what the chain commits.
  return { baseUrl: "", paths, root: anchored.root };
}

/**
 * O-5 Kubo transport: upload to a local IPFS node via its HTTP RPC and
 * return the gateway URL. Wrap with `--wrap-with-directory` semantics by
 * uploading files one by one and returning the last-added CID as the root.
 * Requires `ipfs daemon` (Kubo); the pin is recursive through the directory
 * dag. No auth by default (local node).
 *
 * @param {{ api?: string, gateway?: string }} opts
 */
export function kuboUploader({ api = "http://127.0.0.1:5001/api/v0", gateway = "https://ipfs.io/ipfs" } = {}) {
  let rootCid = null;
  const upload = async (path, bytes) => {
    const form = new FormData();
    form.append("file", new Blob([bytes]), path);
    const res = await fetch(`${api}/add?wrap-with-directory=true&quieter=true`, {
      method: "POST",
      body: form,
    });
    if (!res.ok) throw new Error(`kubo add failed (${res.status}): ${await res.text()}`);
    const cid = (await res.text()).trim();
    rootCid = cid; // with wrap-with-directory, each add returns the dir CID
    return `${gateway}/${cid}/${path}`;
  };
  upload.rootCid = () => rootCid;
  return upload;
}
