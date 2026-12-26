// @prawna/blobgate — frontend-side blob gate: refuse to submit a transaction
// unless the app's own frontend is still reconstructible from chain-committed
// blob data.
//
// The contract side (BlobGate.sol) answers two questions cheaply:
//   liveness(app)            -> (live, oldestAge, blobCount)
//   requireLive(app)         -> reverts unless live (for the contract to call)
// A frontend wants the same answer as a PREFLIGHT: one `eth_call` before the
// user's transaction, so an app whose blobs expired shows a clear message
// instead of failing on-chain (or, worse, working while the UI is unservable
// to everyone else).
//
// Also ships the client-side encoder/decoder for the blob-anchor seam, so a
// frontend needs only an EIP-1193 provider — no ethers on the runtime path,
// matching the loader's O-3 rule.

/// keccak256 selectors (BlobGate.sol). Kept literal so this file has no deps.
///
/// Cross-repo ABI contract: corelay's Rust adapter independently derives
/// `liveness(address)` / `requireLive(address)` from their signatures in its
/// tests (`src/blob_gate.rs`), so a rename here is a breaking change for it.
export const SELECTOR = {
  liveness: "0x489de77c", // liveness(address)
  requireLive: "0x4ce5a06b", // requireLive(address)
  enforced: "0x3f553ed4", // enforced(address)  (auto-getter of the mapping)
  maxAgeOf: "0xff967d16", // maxAgeOf(address)  (auto-getter of the mapping)
  requireLivePayload: "0x72edcd1e", // requireLivePayload(address,bytes)
  isEnforced: "0xd73c8cf9", // isEnforced(address)
  setEnforcement: "0x602d99c7", // setEnforcement(address,bool,uint256)
  blobAnchor: "0xf5d0996b", // blobAnchor()
  blobHashes: "0x76c486b3", // blobHashes()
  blobLocations: "0xceda4c9b", // blobLocations()
};

/// Custom-error selectors, pinned across repos (corelay decodes the same two
/// from the revert text in its Rust adapter — src/blob_gate.rs): a refusal must
/// say the same thing on both ends.
export const ERROR_SELECTOR = {
  NoAnchor: "0xf3980b48", // NoAnchor(address)
  StaleAnchor: "0x261c1361", // StaleAnchor(address,uint256,uint256)
};

/**
 * Decode a BlobGate revert, or null for any other revert data (never mislabel a
 * non-gate failure as a refusal). Mirrors corelay's two decoders
 * (`extract_revert_text` + `decode_custom_error_text`): two shapes reach a
 * client from eth_call:
 *   - raw revert data, or an RPC message with `data: "0x..."` → full ABI
 *     arguments are available (`{name, app, oldest?, maxAge?}`);
 *   - a text form `custom error 0x<sel>: <args>` → only the selector is
 *     reliable; args are left undefined (`{name}`).
 */
export function decodeBlobGateError(errOrData) {
  let text;
  if (typeof errOrData === "string") text = errOrData;
  else if (errOrData && typeof errOrData === "object") {
    text = [errOrData.data, errOrData.message, errOrData.error?.data, errOrData.error?.message]
      .filter(Boolean)
      .join(" ");
  } else return null;

  // 1) a full hex blob (raw revert data or data: "0x...")
  const dataMatch = text.match(/(?:data:\s*"|^\s*)(0x[0-9a-fA-F]{8,})/);
  if (dataMatch) {
    const hex = dataMatch[1];
    const sel = hex.slice(0, 10).toLowerCase();
    const body = hex.slice(10);
    if (sel === ERROR_SELECTOR.NoAnchor && body.length >= 64) {
      return { name: "NoAnchor", app: "0x" + body.slice(24, 64).toLowerCase() };
    }
    if (sel === ERROR_SELECTOR.StaleAnchor && body.length >= 192) {
      return {
        name: "StaleAnchor",
        app: "0x" + body.slice(24, 64).toLowerCase(),
        oldest: Number(BigInt("0x" + body.slice(64, 128))),
        maxAge: Number(BigInt("0x" + body.slice(128, 192))),
      };
    }
    return null; // some other revert data
  }
  // 2) the text form: "custom error 0x<sel>" (args are textual, not reliable)
  const selMatch = text.match(/custom error (0x[0-9a-fA-F]{8})/);
  if (selMatch) {
    const sel = selMatch[1].toLowerCase();
    if (sel === ERROR_SELECTOR.NoAnchor) return { name: "NoAnchor" };
    if (sel === ERROR_SELECTOR.StaleAnchor) return { name: "StaleAnchor" };
  }
  return null;
}

function errorText(err) {
  if (typeof err === "string") return err;
  if (!err || typeof err !== "object") return "";
  return [err.data, err.message, err.error?.data, err.error?.message]
    .filter((x) => typeof x === "string")
    .join(" ");
}

/**
 * True ONLY for an execution revert with EMPTY data — what a node returns for a
 * call to a selector the contract does not implement.
 *
 * Everything else must propagate: a transport failure, a custom-error revert,
 * a bare "execution reverted" without the `data: "0x"` field, or a revert with
 * data. Treating those as "no such getter" would silently skip a check on a
 * dead RPC or a real revert (the bug corelay's `group_blob_gate` had).
 */
export function isMissingSelectorRevert(err) {
  if (err && typeof err === "object" && typeof err.data === "string") {
    if (err.data.toLowerCase() === "0x") return true;
  }
  return /data:\s*"0x"/i.test(errorText(err));
}

/**
 * A `eth_call` SUCCESS with zero-length return data (`"0x"`) is not an answer:
 * it is what an address with NO CODE (or a wrong address, or a contract that
 * fell through) returns. A missing FUNCTION *reverts* with empty data instead
 * (see `isMissingSelectorRevert`) — the two are different wire shapes and must
 * not be conflated. Throw on any return shorter than the requested size, so a
 * codeless address is a hard error rather than a plausible-looking default.
 */
export function requireReturnData(result, bytesNeeded, what) {
  if (typeof result !== "string" || !/^0x[0-9a-fA-F]*$/.test(result)) {
    throw new Error(`blobgate: bad eth_call result for ${what}`);
  }
  if ((result.length - 2) / 2 < bytesNeeded) {
    throw new Error(
      `blobgate: ${what} returned ${(result.length - 2) / 2} bytes, need ${bytesNeeded} ` +
        `(is the contract deployed at that address?)`
    );
  }
  return result;
}

/**
 * `requireLive(app)` as a preflight — the VOID-call path.
 *
 * `requireLive` has no return value, so a successful call answers `"0x"`, which
 * is byte-identical to what `eth_call` returns for an address with NO CODE.
 * No return-data check can separate "the gate ran and passed" from "there is no
 * gate there" — so this checks `eth_getCode` on the gate (and the anchor app)
 * FIRST, then makes the call for its revert semantics:
 *   - gate/app codeless -> hard error naming the address
 *   - call reverts      -> throw `BlobGateError` with the decoded NoAnchor /
 *                          StaleAnchor reason (same wording as the on-chain revert)
 *   - call succeeds     -> the gate ran and passed
 *
 * Every other read in this file returns a value (`liveness` is a 3-tuple, so a
 * codeless gate already throws in the decoder); this is the one shape where a
 * length check is impossible.
 */
export async function preflightRequireLive(eth, gate, app, opts = {}) {
  const blockTag = opts.blockTag ?? "latest";
  // the GATE's code is checked unconditionally: even a no-op requireLive has to
  // dispatch to the gate, and a codeless gate is indistinguishable from a pass.
  await requireContractCode(eth, gate, "gate", blockTag);
  // the APP is only reached when the gate enforces it — `requireLive` returns
  // early on `!enforced[app]` without touching `app`, so a parked group (gate
  // set, not enforced, app zero/expired) is a legitimate deployment and must
  // NOT be refused. Mirror the contract's branch order: read `enforced`, and
  // only then require the app's code.
  const enforcedRes = await eth.request({
    method: "eth_call",
    params: [{ to: gate, data: SELECTOR.enforced + addrWord(app) }, blockTag],
  });
  requireReturnData(enforcedRes, 32, "enforced(address)");
  if (BigInt(enforcedRes) !== 0n) {
    await requireContractCode(eth, app, "anchor app", blockTag);
  }
  const data = SELECTOR.requireLive + addrWord(app);
  try {
    await eth.request({ method: "eth_call", params: [{ to: gate, data }, blockTag] });
  } catch (err) {
    const decoded = decodeBlobGateError(err);
    if (decoded?.name === "NoAnchor") {
      throw new BlobGateError("unanchored", `blob gate: no anchor for app ${decoded.app ?? app} (BlobGate.NoAnchor)`);
    }
    if (decoded?.name === "StaleAnchor") {
      const detail =
        decoded.oldest === undefined
          ? ""
          : ` (oldest blob location ${decoded.oldest}, max ${decoded.maxAge})`;
      throw new BlobGateError(
        "stale",
        `blob gate: stale anchor for app ${decoded.app ?? app}${detail} (BlobGate.StaleAnchor)`
      );
    }
    throw new BlobGateError("call-failed", `blob gate requireLive failed: ${err?.message ?? err}`);
  }
  return { live: true };
}

/** Throw unless `address` has contract code (a void-call preflight cannot tell). */
async function requireContractCode(eth, address, what, blockTag) {
  const code = await eth.request({ method: "eth_getCode", params: [address, blockTag] });
  if (typeof code !== "string" || code === "0x" || code === "") {
    throw new BlobGateError(
      "no-code",
      `no contract code at ${address} (expected the ${what}); a void eth_call cannot tell a pass from an empty address`
    );
  }
}

/// ~18 days of blob availability: 4096 epochs × 32 slots.
export const BLOB_DA_HORIZON_BLOCKS = 4096 * 32;
/// BlobGate.DEFAULT_MAX_AGE — half the horizon.
export const DEFAULT_MAX_AGE_BLOCKS = BLOB_DA_HORIZON_BLOCKS / 2;

const addrWord = (a) => a.toLowerCase().replace(/^0x/, "").padStart(64, "0");

/**
 * Liveness of an app's blob anchor, read through an EIP-1193 provider.
 *
 * @param {{ request: Function }} eth
 * @param {string} gate BlobGate address
 * @param {string} app the app's anchor-source contract (the gateway)
 * @param {{ blockTag?: string, maxAge?: number }} [opts]
 *   `maxAge` overrides the gate's on-chain staleness bound for this check
 *   (a stricter client-side policy than the contract's is always allowed).
 * @returns {Promise<{live: boolean, oldestAgeBlocks: number, blobCount: number,
 *   anchor: string|null, reason: string}>}
 */
export async function checkBlobGate(eth, gate, app, opts = {}) {
  const blockTag = opts.blockTag ?? "latest";
  const call = async (to, data) =>
    eth.request({ method: "eth_call", params: [{ to, data }, blockTag] });

  // the anchor + locations give a precise reason, and let a caller apply a
  // stricter maxAge than the contract's
  // Best-effort diagnostics: an app anchored directly (a PrawnaGateway-shaped
  // source) also exposes its root + per-blob locations. A DataRegistry-commitment
  // app has neither, so a failed read is not an error — the gate's `liveness()`
  // answer below is authoritative for both kinds.
  let anchor = null;
  let locations = [];
  try {
    const anchorRes = await call(app, SELECTOR.blobAnchor);
    anchor = "0x" + requireReturnData(anchorRes, 32, "blobAnchor()").slice(2, 66).toLowerCase();
    const locRes = await call(app, SELECTOR.blobLocations);
    locations = decodeUintArray(locRes);
  } catch (err) {
    // ONLY an empty-data revert means "this app is not a direct anchor source"
    // (the selector does not exist there — a DataRegistry commitment, say).
    // A transport failure or a custom-error revert must propagate: swallowing
    // it would hide a dead RPC or a real revert behind a diagnostics read.
    if (!isMissingSelectorRevert(err)) throw err;
  }

  const [liveWord, oldestAgeWord, blobCountWord] = decodeTuple3(
    await call(gate, SELECTOR.liveness + addrWord(app))
  );
  const oldestAgeBlocks = Number(oldestAgeWord);
  const blobCount = Number(blobCountWord);
  let live = liveWord !== 0n;
  const hasAnchor = anchor !== null && !/^0x0+$/.test(anchor);

  // a client-side staleness bound can only tighten the gate's answer.
  // It must NOT be silently skipped when the per-blob locations are unavailable
  // (a DataRegistry-backed app): a caller that asked for a stricter bound and
  // got the gate's looser answer would be an asymmetric default — fail closed.
  if (opts.maxAge !== undefined) {
    if (locations.length === 0) {
      throw new Error(
        `blobgate: maxAge ${opts.maxAge} requested but the app reports no blob locations ` +
          `(registry-backed anchor) — the client-side bound cannot be enforced`
      );
    }
    const head = await currentBlockNumber(eth, blockTag);
    const oldest = Math.min(...locations);
    const age = head > oldest ? head - oldest : 0;
    live = live && age <= opts.maxAge;
  }

  let reason;
  if (live) {
    reason = anchor
      ? `anchor live (oldest blob ${oldestAgeBlocks} blocks old, ${blobCount} blob(s))`
      : "anchor live (registry-backed commitment; the registry owns the horizon)";
  } else if (anchor !== null && !hasAnchor) {
    reason = "no blob anchor set for this app";
  } else if (blobCount === 0 && anchor === null) {
    reason = "app has no live anchor (registry commitment unavailable or not found)";
  } else if (blobCount === 0) {
    reason = "anchor has no blobs";
  } else {
    reason =
      `frontend anchor is stale: oldest blob is ${oldestAgeBlocks} blocks old (max ` +
      `${opts.maxAge ?? DEFAULT_MAX_AGE_BLOCKS}) — the app's blobs need re-posting (@prawna/repost)`;
  }
  return {
    live,
    oldestAgeBlocks,
    blobCount,
    anchor: hasAnchor ? anchor : null,
    reason,
  };
}

/**
 * Preflight: throw unless the app's frontend is live. Call this immediately
 * before `signer.sendTransaction` (or inside the app's submit handler).
 *
 * @throws {BlobGateError} with `code` "stale" | "unanchored" | "call-failed"
 */
export async function assertBlobGate(eth, gate, app, opts = {}) {
  let res;
  try {
    res = await checkBlobGate(eth, gate, app, opts);
  } catch (err) {
    throw new BlobGateError("call-failed", `blob gate check failed: ${err?.message ?? err}`);
  }
  if (!res.live) {
    const code = res.anchor ? "stale" : "unanchored";
    throw new BlobGateError(code, res.reason);
  }
  return res;
}

export class BlobGateError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "BlobGateError";
    this.code = code;
  }
}

/**
 * Wrap a transaction submitter so it refuses when the frontend anchor is dead.
 * Returns a function with the same signature as `submit`.
 *
 *   const safeSend = gateTransactions({ eth, gate, app, submit: (tx) => signer.sendTransaction(tx) });
 *   await safeSend(tx);
 */
export function gateTransactions({ eth, gate, app, submit, opts = {}, onBlocked }) {
  return async function gated(...args) {
    try {
      await assertBlobGate(eth, gate, app, opts);
    } catch (err) {
      if (onBlocked) onBlocked(err);
      throw err;
    }
    return submit(...args);
  };
}

/**
 * A group/channel's gate *policy* (the two getters, not the verdict):
 * `enforced(app)` and `maxAgeOf(app)` (0 = the contract's DEFAULT_MAX_AGE).
 * Same two reads corelay's Rust adapter makes, so the tables must agree.
 */
export async function readGatePolicy(eth, gate, app) {
  const call = async (sel) =>
    eth.request({ method: "eth_call", params: [{ to: gate, data: sel + addrWord(app) }, "latest"] });
  // both are mapping auto-getters: a single 32-byte word each. A short (or
  // zero-length) return must be an error, not a silently-truncated number —
  // BigInt("0x..10") on a 16-byte word would happily read as 16.
  const enforcedWord = requireReturnData(await call(SELECTOR.enforced), 32, "enforced(address)");
  const maxAgeWord = requireReturnData(await call(SELECTOR.maxAgeOf), 32, "maxAgeOf(address)");
  const maxAge = Number(BigInt(maxAgeWord));
  return {
    enforced: BigInt(enforcedWord) !== 0n,
    maxAge: maxAge === 0 ? DEFAULT_MAX_AGE_BLOCKS : maxAge,
  };
}

/** The anchor's versioned hashes + locations, for display/diagnostics. */
export async function readAnchor(eth, app) {
  const call = async (data) =>
    eth.request({ method: "eth_call", params: [{ to: app, data }, "latest"] });
  const anchorRes = requireReturnData(await call(SELECTOR.blobAnchor), 32, "blobAnchor()");
  const anchor = "0x" + anchorRes.slice(2, 66).toLowerCase();
  const hashes = decodeBytes32Array(await call(SELECTOR.blobHashes));
  let locations;
  try {
    locations = decodeUintArray(await call(SELECTOR.blobLocations));
  } catch (err) {
    if (!isMissingSelectorRevert(err)) throw err; // only a missing getter
    locations = [];
  }
  return { anchor, hashes, locations };
}

async function currentBlockNumber(eth, blockTag) {
  // NB: eth_blockNumber is a hex QUANTITY (minimal hex, e.g. "0x3e8"), not an
  // ABI-encoded 32-byte word — so it may be shorter than 32 bytes by design.
  // It must still be non-empty hex; "0x" (or anything malformed) is an error.
  //
  // A pinned blockTag must be honoured here too: reading state at block N and
  // then computing the age against `latest` would mix two blocks (the same
  // "ignored parameter" bug as a dropped clock). Resolve the tag to a number.
  if (blockTag === undefined || blockTag === "latest" || blockTag === "pending") {
    const hex = await eth.request({ method: "eth_blockNumber", params: [] });
    if (typeof hex !== "string" || !/^0x[0-9a-fA-F]+$/.test(hex)) {
      throw new Error(`blobgate: bad eth_blockNumber result: ${JSON.stringify(hex)}`);
    }
    return Number(BigInt(hex));
  }
  if (typeof blockTag === "number") return blockTag;
  if (typeof blockTag === "string" && /^0x[0-9a-fA-F]+$/.test(blockTag)) return Number(BigInt(blockTag));
  if (typeof blockTag === "string" && /^[0-9]+$/.test(blockTag)) return Number(BigInt(blockTag));
  // named tags ("safe", "finalized", "earliest") — ask the node for that block
  const block = await eth.request({ method: "eth_getBlockByNumber", params: [blockTag, false] });
  if (!block || typeof block.number !== "string") {
    throw new Error(`blobgate: cannot resolve blockTag ${JSON.stringify(blockTag)}`);
  }
  return Number(BigInt(block.number));
}

function decodeUintArray(result) {
  // A zero-length success is a codeless address, not an empty array.
  requireReturnData(result, 64, "uint256[]");
  const raw = result.slice(2);
  const count = parseInt(raw.slice(64, 128), 16);
  if (!Number.isFinite(count)) throw new Error("blobgate: uint256[] count is not a number");
  requireReturnData(result, 64 + count * 32, "uint256[]");
  const out = [];
  for (let i = 0; i < count; i++) {
    const off = 128 + i * 64;
    out.push(Number(BigInt("0x" + raw.slice(off, off + 64))));
  }
  return out;
}

function decodeBytes32Array(result) {
  requireReturnData(result, 64, "bytes32[]");
  const raw = result.slice(2);
  const count = parseInt(raw.slice(64, 128), 16);
  if (!Number.isFinite(count)) throw new Error("blobgate: bytes32[] count is not a number");
  requireReturnData(result, 64 + count * 32, "bytes32[]");
  const out = [];
  for (let i = 0; i < count; i++) {
    const off = 128 + i * 64;
    out.push("0x" + raw.slice(off, off + 64).toLowerCase());
  }
  return out;
}

function decodeTuple3(result) {
  requireReturnData(result, 96, "liveness()");
  const raw = result.slice(2);
  return [
    BigInt("0x" + raw.slice(0, 64)),
    BigInt("0x" + raw.slice(64, 128)),
    BigInt("0x" + raw.slice(128, 192)),
  ];
}
