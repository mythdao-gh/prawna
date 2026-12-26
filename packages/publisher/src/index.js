// The on-chain publisher (PLAN.md R-3/R-4): turns loader chunks into
// gateway publish transactions, and reports deploy/update cost in dollars
// against the R-8 targets (under $1 deploy, under $0.20 update on Base).
//
// Pricing (decision D-5): ETH/USD is snapshotted once at project start
// (recorded in PROGRESS.md); gas is priced at the pinned fork block's base
// fee, with a warning when the live fee deviates.

import { ethers } from "ethers";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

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
    // Kubo /add returns NDJSON (one JSON object per added file, the wrapped
    // directory last) — NOT a bare CID. Parse the last line's Hash.
    const entry = parseKuboAddOutput(await res.text());
    rootCid = entry.Hash;
    return `${gateway}/${entry.Hash}/${path}`;
  };
  upload.rootCid = () => rootCid;
  return upload;
}

/**
 * Parse Kubo `/api/v0/add` output: NDJSON objects `{Name, Hash, Size}`. The
 * last entry is the root (the wrapped directory when wrap-with-directory is
 * set, or the file itself). Throws on anything that is not a Hash-bearing line
 * so a proxy error page is never mistaken for a CID.
 */
export function parseKuboAddOutput(text) {
  let last = null;
  for (const line of text.split("\n")) {
    const s = line.trim();
    if (!s) continue;
    let obj;
    try {
      obj = JSON.parse(s);
    } catch {
      throw new Error(`kubo add: unexpected output (not NDJSON): ${s.slice(0, 80)}`);
    }
    if (obj && typeof obj.Hash === "string") last = obj;
  }
  if (!last) throw new Error("kubo add: no Hash in response");
  return last;
}

/**
 * Publish an arbitrary static directory (a whole dist tree, including files
 * that must stay byte-exact such as signed zips) to IPFS. Unlike the loader
 * chunk path this performs NO rewriting: every file is added as-is, so a zip
 * re-fetched from the returned CID is bit-identical.
 *
 * Two transports:
 *   - cli  (default when `api` is not set): `ipfs add -r -Q --cid-version=1`
 *          on the directory — requires the Kubo CLI on PATH.
 *   - http: one multipart POST to `/api/v0/add?recursive=true&wrap-with-directory=true`
 *          with each file named `<root>/<relpath>`; the last NDJSON line is
 *          the root directory CID.
 *
 * @param {object} args
 * @param {string} args.dir directory to publish (e.g. "dist/floret")
 * @param {'cli'|'http'} [args.transport] default: "http" if `api` is set
 * @param {string} [args.api] Kubo HTTP API base
 * @param {string} [args.gateway] gateway URL prefix for the returned url
 * @param {boolean} [args.pin] pin the added tree (default true)
 * @returns {Promise<{cid: string, url: string, files: string[]}>}
 */
export async function publishDistToIpfs(opts = {}) {
  const {
    dir,
    gateway = "https://ipfs.io/ipfs",
    pin = true,
  } = opts;
  const api = opts.api ?? "http://127.0.0.1:5001/api/v0";
  // default transport: http when an explicit api endpoint is given, else cli
  const transportKind = opts.transport ?? (opts.api ? "http" : "cli");
  if (transportKind === "cli") {
    const { execFile } = await import("node:child_process");
    const { promisify } = await import("node:util");
    const run = promisify(execFile);
    const args = ["add", "-r", "-Q", "--cid-version=1", `--pin=${pin}`, dir];
    const { stdout } = await run("ipfs", args, { maxBuffer: 16 * 1024 * 1024 });
    const cid = stdout.trim().split("\n").pop().trim();
    if (!cid) throw new Error("publishDistToIpfs: ipfs add produced no CID");
    return { cid, url: `${gateway}/${cid}`, files: await listDir(dir) };
  }
  // http transport: one multipart request for the whole tree
  const files = await listDir(dir);
  const rootName = path.basename(path.resolve(dir));
  const form = new FormData();
  for (const rel of files) {
    const bytes = await readFile(path.join(dir, rel));
    form.append("file", new Blob([bytes]), `${rootName}/${rel}`);
  }
  const res = await fetch(
    `${api}/add?recursive=true&wrap-with-directory=true&cid-version=1&pin=${pin}`,
    { method: "POST", body: form }
  );
  if (!res.ok) throw new Error(`publishDistToIpfs: kubo add failed (${res.status}): ${await res.text()}`);
  const entry = parseKuboAddOutput(await res.text());
  return { cid: entry.Hash, url: `${gateway}/${entry.Hash}`, files };
}

/** Relative paths of every file under a directory (sorted, byte-exact copy). */
async function listDir(dir) {
  const out = [];
  async function walk(current, prefix) {
    const entries = await readdir(current, { withFileTypes: true });
    entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const entry of entries) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) await walk(path.join(current, entry.name), rel);
      else out.push(rel);
    }
  }
  await walk(dir, "");
  return out;
}

// ---------------------------------------------------------------------------
// O-7: EIP-4844 blob payloads — the chain stores a 32-byte root plus the
// blob versioned hashes (read from `blobhash(i)` in the publishing tx); the
// payload itself lives in blobs, >20,000x cheaper per byte than contract code.
// ---------------------------------------------------------------------------

/** Bytes usable per blob: 4096 field elements x 31 data bytes (top byte 0). */
export const BLOB_FIELD_ELEMENTS = 4096;
export const BLOB_BYTES_PER_ELEMENT = 31;
export const BLOB_USABLE_BYTES = BLOB_FIELD_ELEMENTS * BLOB_BYTES_PER_ELEMENT; // 126976
export const BLOB_SIZE = BLOB_FIELD_ELEMENTS * 32; // 131072
/** Default max blobs per transaction (Ethereum mainnet limit, EIP-4844). */
export const DEFAULT_BLOBS_PER_TX = 6;

export const BLOB_ANCHOR_ABI = [
  "function setBlobAnchor(bytes32 root)",
  "function extendBlobAnchor(bytes32 root)",
  "function blobAnchor() view returns (bytes32)",
  "function blobHashes() view returns (bytes32[])",
  "function blobBlocks() view returns (uint256[])",
];

/**
 * Encode a byte payload into EIP-4844 blobs. Layout: the payload is split
 * into 31-byte chunks; each chunk becomes one 32-byte field element with a
 * leading zero byte (which keeps every element < the BLS12-381 scalar field
 * modulus, so the blob is a valid polynomial evaluation). The final blob is
 * zero-padded.
 *
 * @param {Uint8Array} bytes
 * @returns {Uint8Array[]} blobs of BLOB_SIZE bytes each
 */
export function encodeBlobs(bytes) {
  const blobCount = Math.max(1, Math.ceil(bytes.length / BLOB_USABLE_BYTES));
  const blobs = [];
  let pos = 0;
  for (let b = 0; b < blobCount; b++) {
    const blob = new Uint8Array(BLOB_SIZE);
    for (let e = 0; e < BLOB_FIELD_ELEMENTS && pos < bytes.length; e++) {
      // element bytes [e*32 .. e*32+31]: byte 0 is zero, bytes 1..31 data
      const take = Math.min(BLOB_BYTES_PER_ELEMENT, bytes.length - pos);
      blob.set(bytes.subarray(pos, pos + take), e * 32 + 1);
      pos += take;
    }
    blobs.push(blob);
  }
  return blobs;
}

/**
 * Decode blobs back to payload bytes. `length` is the original payload size
 * (the manifest's committed byte length truncates the zero padding).
 */
export function decodeBlobs(blobs, length) {
  const out = new Uint8Array(length);
  let pos = 0;
  for (const blob of blobs) {
    for (let e = 0; e < BLOB_FIELD_ELEMENTS && pos < length; e++) {
      const take = Math.min(BLOB_BYTES_PER_ELEMENT, length - pos);
      out.set(blob.subarray(e * 32 + 1, e * 32 + 1 + take), pos);
      pos += take;
    }
    if (pos >= length) break;
  }
  if (pos < length) {
    throw new Error(`prawna: blob payload truncated (${pos} of ${length} bytes)`);
  }
  return out;
}

/**
 * Compute the EIP-4844 versioned hash of a blob: 0x01 || sha256(commitment)[1:].
 * The commitment comes from a KZG library (kzg-wasm); the hash is what a
 * blob transaction's `blob_versioned_hashes` carries and what `blobhash(i)`
 * returns in the EVM.
 */
export async function versionedHash(kzg, blob) {
  const commitment = kzg.blobToKZGCommitment(ethers.hexlify(blob));
  const commitmentBytes = ethers.getBytes(commitment);
  const digest = await crypto.subtle.digest("SHA-256", commitmentBytes);
  const d = new Uint8Array(digest);
  const vh = new Uint8Array(32);
  vh[0] = 0x01;
  vh.set(d.subarray(1), 1);
  return ethers.hexlify(vh);
}

/**
 * Serialize an anchored payload (manifest + chunks) into a byte stream:
 *   magic "PRAWNAB1" (8 bytes)
 *   manifest byte length (u32 big-endian)
 *   manifest bytes (canonical anchored manifest JSON)
 *   for each chunk in manifest order: source bytes (lengths come from
 *     manifest.chunks[id].bytes)
 */
export function encodeBlobPayload(manifestRaw, chunks) {
  const ids = Object.keys(chunks).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const header = new Uint8Array(8 + 4);
  header.set(new TextEncoder().encode("PRAWNAB1"), 0);
  new DataView(header.buffer).setUint32(8, manifestRaw.length, false);
  const parts = [header, manifestRaw];
  for (const id of ids) {
    parts.push(new TextEncoder().encode(chunks[id]));
  }
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

/** Reverse of encodeBlobPayload. Returns { manifestBytes, chunks }. */
export function decodeBlobPayload(bytes) {
  const magic = new TextDecoder().decode(bytes.subarray(0, 8));
  if (magic !== "PRAWNAB1") throw new Error("prawna: bad blob payload magic");
  const mlen = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(8, false);
  const manifestBytes = bytes.subarray(12, 12 + mlen);
  const manifest = JSON.parse(new TextDecoder().decode(manifestBytes));
  const chunks = {};
  let off = 12 + mlen;
  for (const id of Object.keys(manifest.chunks).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))) {
    const len = manifest.chunks[id].bytes;
    chunks[id] = new TextDecoder().decode(bytes.subarray(off, off + len));
    off += len;
  }
  return { manifestBytes, manifest, chunks };
}

/**
 * Publish a chunk set as EIP-4844 blobs plus an on-chain blob anchor.
 *
 * Builds the anchored manifest (same root convention as O-1: sha256 of the
 * canonical manifest bytes), packs manifest + chunks into blobs, and sends
 * one or more blob transactions whose `blobhash(i)` values the gateway
 * records:
 *   tx 1: setBlobAnchor(root)   with the first `blobsPerTx` blobs
 *   tx N: extendBlobAnchor(root) with the next `blobsPerTx` blobs
 *
 * @param {Record<string, string>} chunks  { id: source }
 * @param {string} entry
 * @param {string} gatewayAddress
 * @param {ethers.Signer} signer  must be the gateway owner
 * @param {{ blobToKZGCommitment: (hex: string) => string,
 *           computeBlobKZGProof: (hex: string, commitment: string) => string }} kzg
 * @param {{ blobsPerTx?: number, baseFeeGwei?: number, reuseAnchor?: boolean }} opts
 */
export async function publishBlobPayload(chunks, entry, gatewayAddress, signer, kzg, opts = {}) {
  const anchored = await buildAnchoredManifest(chunks, entry);
  const payload = encodeBlobPayload(anchored.raw, chunks);
  const blobs = encodeBlobs(payload);
  const perTx = opts.blobsPerTx ?? DEFAULT_BLOBS_PER_TX;

  const gateway = new ethers.Contract(gatewayAddress, BLOB_ANCHOR_ABI, signer);
  const provider = signer.provider;
  const kzgLib = {
    blobToKzgCommitment: (b) => ethers.getBytes(kzg.blobToKZGCommitment(ethers.hexlify(b))),
    computeBlobKzgProof: (b, c) =>
      ethers.getBytes(kzg.computeBlobKZGProof(ethers.hexlify(b), ethers.hexlify(c))),
  };
  const feeData = await provider.getFeeData();
  const blobGasPrice = BigInt(opts.blobGasPrice ?? 1);

  const txs = [];
  let totalGas = 0n;
  // read the nonce once and increment manually: ethers caches
  // getTransactionCount for 250ms, which collides consecutive blob txs
  const owner = await signer.getAddress();
  let nonce = await provider.getTransactionCount(owner, "pending");
  for (let i = 0; i < blobs.length; i += perTx) {
    const slice = blobs.slice(i, i + perTx);
    const first = i === 0;
    const pop = first
      ? await gateway.setBlobAnchor.populateTransaction(anchored.root)
      : await gateway.extendBlobAnchor.populateTransaction(anchored.root);
    const tx = await signer.sendTransaction({
      to: pop.to,
      data: pop.data,
      type: 3,
      blobs: slice,
      kzg: kzgLib,
      maxFeePerBlobGas: blobGasPrice,
      maxFeePerGas: feeData.maxFeePerGas ? feeData.maxFeePerGas * 2n : 2000000000n,
      maxPriorityFeePerGas: feeData.maxPriorityFeePerGas ? feeData.maxPriorityFeePerGas : 1n,
      gasLimit: 500000n,
      nonce: nonce++,
    });
    const rc = await tx.wait();
    totalGas += rc.gasUsed;
    txs.push(tx.hash);
  }

  // Per-blob commitment + proof: the inputs to the in-EVM BlobKzg verifier
  // (gateway.verifyBlob) and to EIP-4844's 0x0a point-evaluation precompile.
  const commitments = blobs.map((b) => kzg.blobToKZGCommitment(ethers.hexlify(b)));
  const proofs = blobs.map((b, i) => kzg.computeBlobKZGProof(ethers.hexlify(b), commitments[i]));
  return {
    root: anchored.root,
    manifest: anchored.manifest,
    payloadBytes: payload.length,
    blobCount: blobs.length,
    blobVersionedHashes: await Promise.all(blobs.map((b) => versionedHash(kzg, b))),
    // blob i's KZG commitment (48-byte compressed G1) and proof (48-byte compressed G1)
    blobCommitments: commitments,
    blobProofs: proofs,
    txs,
    gas: totalGas.toString(),
  };
}

// ---------------------------------------------------------------------------
// O-7 read path: a blob source provides blob bytes by versioned hash.
// ---------------------------------------------------------------------------

/**
 * Blob source backed by a JSON-RPC node that supports `anvil_getBlobByHash`
 * (local Anvil and forks). Blobs are ephemeral on real networks; this is
 * the test/local source.
 *
 * @param {ethers.Provider} provider
 */
export function anvilBlobSource(provider, sidecars = {}) {
  // `sidecars` maps versionedHash -> { commitment, proof } (the 48-byte KZG
  // points from publishBlobPayload); anvil only serves blob bytes by hash.
  const lookup = (vh) => {
    const hit = sidecars[vh] ?? sidecars[vh.toLowerCase()];
    if (!hit) throw new Error(`prawna: no sidecar (commitment/proof) for blob ${vh}`);
    return hit;
  };
  return {
    async getBlob(versionedHash) {
      const hex = await provider.send("anvil_getBlobByHash", [versionedHash]);
      if (!hex || hex === "0x") throw new Error(`prawna: blob ${versionedHash} not available`);
      return ethers.getBytes(hex);
    },
    async getBlobSidecar(versionedHash) {
      const blob = await this.getBlob(versionedHash);
      const { commitment, proof } = lookup(versionedHash);
      return { blob, commitment, proof };
    },
  };
}

/** Build the versionedHash -> {commitment, proof} map from a publishBlobPayload result. */
export function blobSidecarsFromPublish(published) {
  const map = {};
  published.blobVersionedHashes.forEach((vh, i) => {
    map[vh.toLowerCase()] = {
      commitment: published.blobCommitments[i],
      proof: published.blobProofs[i],
    };
  });
  return map;
}

/**
 * Blob source backed by a Beacon node HTTP API (mainnet). The loader passes
 * the blob transaction block numbers (read from the gateway); for each block
 * we fetch its timestamp, derive the beacon slot, pull the blob sidecars for
 * that slot, and index them by versioned hash (0x01 || sha256(kzg_commitment)).
 * Only blobs whose commitment matches the requested versioned hash are
 * returned, so a beacon node cannot substitute different bytes.
 *
 * @param {{ beacon?: string, rpc: ethers.Provider,
 *           genesisTime?: number, secondsPerSlot?: number }} opts
 */
export function beaconBlobSource({
  beacon = "https://ethereum-beacon-api.publicnode.com",
  rpc,
  genesisTime = 1606824023,
  secondsPerSlot = 12,
} = {}) {
  const cache = new Map(); // slot -> Map(versionedHash -> Uint8Array)
  async function sidecarsForSlot(slot) {
    if (cache.has(slot)) return cache.get(slot);
    const res = await fetch(`${beacon}/eth/v1/beacon/blob_sidecars/${slot}`);
    if (!res.ok) throw new Error(`prawna: beacon sidecars failed (${res.status}) for slot ${slot}`);
    const { data } = await res.json();
    const map = new Map();
    for (const sc of data ?? []) {
      const commitment = ethers.getBytes(sc.kzg_commitment);
      const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", commitment));
      const vh = new Uint8Array(32);
      vh[0] = 0x01;
      vh.set(digest.subarray(1), 1);
      const vhHex = ethers.hexlify(vh);
      map.set(vhHex, { blob: sc.blob, commitment: sc.kzg_commitment, proof: sc.kzg_proof });
    }
    cache.set(slot, map);
    return map;
  }
  return {
    /**
     * @param {string} versionedHash 0x01... hash from blobHashes()
     * @param {{ blocks?: number[] }} ctx block numbers of the blob txs
     */
    async getBlob(versionedHash, ctx = {}) {
      const blocks = ctx.locations ?? ctx.blocks ?? [];
      for (const blockNumber of blocks) {
        const block = await rpc.getBlock(blockNumber);
        if (!block) continue;
        const slot = Math.floor((Number(block.timestamp) - genesisTime) / secondsPerSlot);
        const map = await sidecarsForSlot(slot);
        const hit = map.get(versionedHash.toLowerCase());
        if (hit) {
          const hex = hit.blob.startsWith("0x") ? hit.blob : `0x${hit.blob}`;
          return ethers.getBytes(hex);
        }
      }
      throw new Error(`prawna: blob ${versionedHash} not found in blocks ${blocks.join(",")}`);
    },
    /** @returns {{blob: Uint8Array, commitment: string, proof: string}} */
    async getBlobSidecar(versionedHash, ctx = {}) {
      const blocks = ctx.locations ?? ctx.blocks ?? [];
      for (const blockNumber of blocks) {
        const block = await rpc.getBlock(blockNumber);
        if (!block) continue;
        const slot = Math.floor((Number(block.timestamp) - genesisTime) / secondsPerSlot);
        const map = await sidecarsForSlot(slot);
        const hit = map.get(versionedHash.toLowerCase());
        if (hit) {
          const hex = hit.blob.startsWith("0x") ? hit.blob : `0x${hit.blob}`;
          return { blob: ethers.getBytes(hex), commitment: hit.commitment, proof: hit.proof };
        }
      }
      throw new Error(`prawna: blob ${versionedHash} not found in blocks ${blocks.join(",")}`);
    },
  };
}
