// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title BlobGate — "is my frontend still on-chain?" as a transaction precondition.
/// @notice An on-chain app that only makes sense next to its frontend can require
/// the frontend's blob anchor to still be *live* before accepting a call. Blob
/// data itself lives off-chain (EIP-4844, ~18 day retention), so "live" here
/// means: the app has a committed anchor, and the anchor's blobs were (re)posted
/// recently enough that a fresh client can still fetch and verify them.
///
/// Two independent pieces, both cheap and view-only:
///
///   1. **freshness** — each blob's most recent location block (refreshed by
///      `repostBlobs`) must be within `maxAge` of the current block. A payload
///      whose blobs have all been pruned (no repost for ~18 days) fails.
///   2. **content** — the caller supplies the frontend bytes (manifest + chunks,
///      or any committed blob) and the anchor root; the gate recomputes
///      `sha256(payload) == root`, so the transaction is bound to the *actual*
///      frontend the app intends to be used with.
///
/// The result is an `isLive` / `requireLive` pair a consumer contract (or a
/// preflight `eth_call` in a frontend) uses to refuse service when the app's
/// own UI can no longer be reconstructed from chain-committed data.
///
/// This is deliberately *not* a KZG check: the blob bytes are not supplied, only
/// their commitment and the payload that the commitment anchors. Full blob
/// verification (blob bytes, commitment, proof) is `PrawnaGateway.verifyBlob`
/// with `BlobKzg`; a consumer that wants both calls `requireLive` (cheap,
/// per-transaction) and verifies actual blobs once (e.g. on a load path).
interface IBlobAnchorSource {
    function blobAnchor() external view returns (bytes32);
    function blobHashes() external view returns (bytes32[] memory);
    function blobLocations() external view returns (uint256[] memory);
}

/// @title BlobGate
/// @notice Stateless library-style gate plus a small configurable registry the
/// same way `AttestationGate` is configured: one shared instance answers for many
/// apps, keyed by the app's anchor-source contract.
contract BlobGate {
    /// Default staleness bound: half of the ~18 day retention window
    /// (4096 epochs × 32 slots), leaving the other half as repost headroom.
    uint256 public constant DEFAULT_MAX_AGE = (4096 * 32) / 2;

    /// @notice app (its anchor-source contract) => allowed staleness in blocks.
    /// Zero means "use DEFAULT_MAX_AGE".
    mapping(address => uint256) public maxAgeOf;
    /// @notice app => whether the gate is enforced for it at all.
    mapping(address => bool) public enforced;

    address public owner;

    event EnforcementSet(address indexed app, bool enforced, uint256 maxAge);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    error NotOwner();
    error NoAnchor(address app);
    error StaleAnchor(address app, uint256 oldestLocation, uint256 maxAge);
    error PayloadMismatch(bytes32 expected, bytes32 actual);

    constructor() {
        owner = msg.sender;
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    /// @notice Turn the gate on/off for an app and set its staleness bound.
    /// @param maxAge blocks of allowed staleness for the app's oldest blob
    ///        location (0 = DEFAULT_MAX_AGE).
    function setEnforcement(address app, bool on, uint256 maxAge) external onlyOwner {
        enforced[app] = on;
        maxAgeOf[app] = maxAge;
        emit EnforcementSet(app, on, maxAge);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }

    /// @notice Liveness of an app's blob anchor at the current block.
    /// @return live        true when the anchor exists, has blobs, and its OLDEST
    ///                     blob location is within the app's staleness bound
    /// @return oldestAge   blocks since the oldest blob was last (re)posted
    /// @return blobCount   number of blobs in the anchor
    function liveness(address app)
        public
        view
        returns (bool live, uint256 oldestAge, uint256 blobCount)
    {
        IBlobAnchorSource src = IBlobAnchorSource(app);
        bytes32 root = src.blobAnchor();
        if (root == bytes32(0)) return (false, type(uint256).max, 0);
        uint256[] memory locations = src.blobLocations();
        blobCount = locations.length;
        if (blobCount == 0) return (false, type(uint256).max, 0);
        uint256 maxAge = maxAgeOf[app] == 0 ? DEFAULT_MAX_AGE : maxAgeOf[app];
        uint256 oldest = type(uint256).max;
        for (uint256 i = 0; i < blobCount; i++) {
            if (locations[i] < oldest) oldest = locations[i];
        }
        // via_ir-safe: block.number is read once here
        oldestAge = block.number > oldest ? block.number - oldest : 0;
        live = oldestAge <= maxAge;
    }

    /// @notice Throwing form: revert unless the app's frontend anchor is live.
    /// A consumer contract calls this at the top of a state-changing function.
    function requireLive(address app) external view {
        if (!enforced[app]) return; // not gated: no-op
        (bool live, uint256 oldestAge, uint256 blobCount) = liveness(app);
        if (blobCount == 0) revert NoAnchor(app);
        uint256 maxAge = maxAgeOf[app] == 0 ? DEFAULT_MAX_AGE : maxAgeOf[app];
        if (!live) {
            IBlobAnchorSource src = IBlobAnchorSource(app);
            uint256[] memory locations = src.blobLocations();
            uint256 oldest = type(uint256).max;
            for (uint256 i = 0; i < locations.length; i++) {
                if (locations[i] < oldest) oldest = locations[i];
            }
            revert StaleAnchor(app, oldest, oldestAge > maxAge ? maxAge : maxAge);
        }
    }

    /// @notice Content + liveness in one call: the supplied frontend payload must
    /// hash to the app's committed anchor (sha256, the prawna root convention) AND
    /// the anchor's blobs must still be live.
    /// @param app     the app's anchor-source contract
    /// @param payload the frontend bytes (e.g. the canonical anchored manifest)
    function requireLivePayload(address app, bytes calldata payload) external view returns (bytes32 root) {
        IBlobAnchorSource src = IBlobAnchorSource(app);
        root = src.blobAnchor();
        if (root == bytes32(0)) revert NoAnchor(app);
        bytes32 actual = sha256(payload);
        if (actual != root) revert PayloadMismatch(root, actual);
        if (enforced[app]) {
            (bool live,, uint256 blobCount) = liveness(app);
            if (blobCount == 0) revert NoAnchor(app);
            if (!live) revert StaleAnchor(app, 0, maxAgeOf[app] == 0 ? DEFAULT_MAX_AGE : maxAgeOf[app]);
        }
    }

    /// @notice Whether `app` is subject to the gate.
    function isEnforced(address app) external view returns (bool) {
        return enforced[app];
    }
}
