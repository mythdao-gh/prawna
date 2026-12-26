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
///
/// ## Pluggable anchor source
///
/// An app's anchor is resolved through a per-app source, so the gate is not
/// coupled to one registry:
///
///   - `AnchorKind.Direct` (default): `app` is an `IBlobAnchorSource` itself —
///     a `PrawnaGateway` or anything with the same three views
///     (`blobAnchor()` / `blobHashes()` / `blobLocations()`). Freshness is the
///     per-blob `maxAge` check below.
///   - `AnchorKind.DataRegistryCommitment`: `app` is a `mythdao/blobs`
///     DataRegistry commitment id (`anchorRef[app]`). The registry's
///     `isAvailable` already enforces the FULL retention horizon on the
///     blob/proof routes, so the gate uses that as the hard stop and does not
///     duplicate the versioned-hash binding. Publishing there already rejects a
///     blob-anchored commitment whose `blobhash(i)` differs, so a claimant
///     cannot point at someone else's blob.
///
/// Two thresholds, one constant: the registry hard-stops at the full window
/// (`4096 epochs × 32 slots`), the gate warns/reports staleness at `maxAge`
/// (default half the window) so an app can re-post before it goes dark.
interface IBlobAnchorSource {
    function blobAnchor() external view returns (bytes32);
    function blobHashes() external view returns (bytes32[] memory);
    function blobLocations() external view returns (uint256[] memory);
}

/// @notice Read surface of the `mythdao/blobs` DataRegistry (resolved by name so
/// BlobGate carries no import on that package).
///
/// NOTE: `recordOf` returns a STRUCT, so its ABI return starts with an offset
/// word — declaring it as a flat tuple would shift every field by one word.
/// The struct must be declared here, in the same field order as the registry's
/// `Record` (pinned by tests against the real contract in
/// contracts/test/DataRegistryIntegration.t.sol).
interface IDataRegistryLike {
    struct Record {
        bytes32 schemeId;
        bytes32 commitment;
        bytes32 blobVersionedHash;
        address publisher;
        uint64 publishedAt;
        uint64 availableUntil;
        string archiveURI;
        bool exists;
    }

    function isAvailable(bytes32 commitmentId) external view returns (bool);
    function recordOf(bytes32 commitmentId) external view returns (Record memory);
}

/// @notice How an app addresses its anchor.
enum AnchorKind {
    /// `app` IS an IBlobAnchorSource (a PrawnaGateway or equivalent).
    Direct,
    /// `app` is a DataRegistry commitment: `anchorRef[app]` is the commitmentId.
    DataRegistryCommitment
}

/// @notice A resolved anchor: the content root plus the blobs backing it.
/// `locations` is empty when the source cannot report them (a DataRegistry
/// commitment), in which case the registry's own horizon check is the timing.
struct AnchorView {
    bytes32 root;
    bytes32[] hashes;
    uint256[] locations;
    bool ok;
    bool live;
}

/// @title BlobGate
/// @notice One shared instance answers for many apps, keyed by the app's anchor
/// source, the same way `AttestationGate` is configured.
contract BlobGate {
    /// Default staleness bound: half of the ~18 day retention window
    /// (4096 epochs × 32 slots), leaving the other half as repost headroom.
    uint256 public constant DEFAULT_MAX_AGE = (4096 * 32) / 2;

    /// @notice app (its anchor-source contract) => allowed staleness in blocks.
    /// Zero means "use DEFAULT_MAX_AGE".
    mapping(address => uint256) public maxAgeOf;
    /// @notice app => whether the gate is enforced for it at all.
    mapping(address => bool) public enforced;
    /// @notice app => how to resolve its anchor (default: Direct).
    mapping(address => AnchorKind) public anchorKind;
    /// @notice app => the DataRegistry commitmentId (only for
    /// DataRegistryCommitment kind).
    mapping(address => bytes32) public anchorRef;
    /// @notice The DataRegistry consulted for DataRegistryCommitment anchors
    /// (zero = that route is unusable).
    IDataRegistryLike public dataRegistry;

    address public owner;

    event EnforcementSet(address indexed app, bool enforced, uint256 maxAge);
    event AnchorSourceSet(address indexed app, AnchorKind kind, bytes32 anchorRef);
    event DataRegistrySet(address indexed registry);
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

    /// @notice Point an app at a DataRegistry commitment (or back to Direct).
    function setAnchorSource(address app, AnchorKind kind, bytes32 ref_) external onlyOwner {
        anchorKind[app] = kind;
        anchorRef[app] = ref_;
        emit AnchorSourceSet(app, kind, ref_);
    }

    function setDataRegistry(IDataRegistryLike registry) external onlyOwner {
        dataRegistry = registry;
        emit DataRegistrySet(address(registry));
    }

    function transferOwnership(address newOwner) external onlyOwner {
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }

    /// @notice Resolve an app's anchor through its configured source. Never
    /// reverts: a missing/unusable/unavailable anchor comes back as `ok=false`
    /// (or `live=false`) so callers can report a reason instead of guessing.
    function resolveAnchor(address app) public view returns (AnchorView memory view_) {
        if (anchorKind[app] == AnchorKind.DataRegistryCommitment) {
            IDataRegistryLike registry = dataRegistry;
            if (address(registry) == address(0)) return view_;
            bytes32 commitmentId = anchorRef[app];
            IDataRegistryLike.Record memory r = registry.recordOf(commitmentId);
            if (!r.exists) return view_;
            view_.ok = true;
            // the content root for a blob-anchored record IS the versioned hash;
            // proof-bound records carry their own commitment, which only the
            // registry can bind, so use `commitment` there.
            view_.root = r.blobVersionedHash == r.commitment ? r.blobVersionedHash : r.commitment;
            // The registry's isAvailable is the hard stop at the FULL horizon
            // (the gate's maxAge is the earlier, consumer-side warning line).
            // Note: past the horizon a record with an archiveURI is still
            // *available* (retrievable) while the blob anchor is NOT *live* —
            // the gate's `live` answers the narrower "are the blobs still here"
            // question, so the horizon guard is applied independently of
            // isAvailable.
            bool available = registry.isAvailable(commitmentId);
            bool withinHorizon = r.availableUntil == 0 || block.number <= uint256(r.availableUntil);
            view_.live = available && withinHorizon;
            return view_;
        }
        IBlobAnchorSource src = IBlobAnchorSource(app);
        view_.root = src.blobAnchor();
        view_.hashes = src.blobHashes();
        view_.locations = src.blobLocations();
        view_.ok = true;
    }

    /// @notice Liveness of an app's blob anchor at the current block.
    /// @return live        true when the anchor exists, has blobs, and its OLDEST
    ///                     blob location is within the app's staleness bound
    ///                     (for a DataRegistry commitment: the registry says the
    ///                     commitment is available and inside its horizon)
    /// @return oldestAge   blocks since the oldest blob was last (re)posted
    ///                     (0 for a DataRegistry commitment, which reports none)
    /// @return blobCount   number of blobs in the anchor (0 for a registry
    ///                     commitment)
    function liveness(address app)
        public
        view
        returns (bool live, uint256 oldestAge, uint256 blobCount)
    {
        AnchorView memory view_ = resolveAnchor(app);
        if (!view_.ok || view_.root == bytes32(0)) return (false, type(uint256).max, 0);
        if (anchorKind[app] == AnchorKind.DataRegistryCommitment) {
            return (view_.live, 0, 0);
        }
        blobCount = view_.locations.length;
        if (blobCount == 0) return (false, type(uint256).max, 0);
        uint256 maxAge = maxAgeOf[app] == 0 ? DEFAULT_MAX_AGE : maxAgeOf[app];
        uint256 oldest = type(uint256).max;
        for (uint256 i = 0; i < blobCount; i++) {
            if (view_.locations[i] < oldest) oldest = view_.locations[i];
        }
        // via_ir-safe: block.number is read once here
        oldestAge = block.number > oldest ? block.number - oldest : 0;
        live = oldestAge <= maxAge;
    }

    /// @notice Throwing form: revert unless the app's frontend anchor is live.
    /// A consumer contract calls this at the top of a state-changing function.
    function requireLive(address app) external view {
        if (!enforced[app]) return; // not gated: no-op
        AnchorView memory view_ = resolveAnchor(app);
        if (!view_.ok || view_.root == bytes32(0)) revert NoAnchor(app);
        uint256 maxAge = maxAgeOf[app] == 0 ? DEFAULT_MAX_AGE : maxAgeOf[app];
        if (anchorKind[app] == AnchorKind.DataRegistryCommitment) {
            if (!view_.live) revert StaleAnchor(app, 0, maxAge);
            return;
        }
        uint256 count = view_.locations.length;
        if (count == 0) revert NoAnchor(app);
        uint256 oldest = type(uint256).max;
        for (uint256 i = 0; i < count; i++) {
            if (view_.locations[i] < oldest) oldest = view_.locations[i];
        }
        uint256 age = block.number > oldest ? block.number - oldest : 0;
        if (age > maxAge) revert StaleAnchor(app, oldest, maxAge);
    }

    /// @notice Content + liveness in one call: the supplied frontend payload must
    /// hash to the app's committed anchor (sha256, the prawna root convention) AND
    /// the anchor's blobs must still be live.
    /// @param app     the app's anchor-source contract
    /// @param payload the frontend bytes (e.g. the canonical anchored manifest)
    function requireLivePayload(address app, bytes calldata payload) external view returns (bytes32 root) {
        AnchorView memory view_ = resolveAnchor(app);
        if (!view_.ok || view_.root == bytes32(0)) revert NoAnchor(app);
        root = view_.root;
        bytes32 actual = sha256(payload);
        if (actual != root) revert PayloadMismatch(root, actual);
        if (enforced[app]) {
            (bool live,, uint256 blobCount) = liveness(app);
            if (anchorKind[app] == AnchorKind.Direct && blobCount == 0) revert NoAnchor(app);
            if (!live) {
                uint256 maxAge = maxAgeOf[app] == 0 ? DEFAULT_MAX_AGE : maxAgeOf[app];
                revert StaleAnchor(app, 0, maxAge);
            }
        }
    }

    /// @notice Whether `app` is subject to the gate.
    function isEnforced(address app) external view returns (bool) {
        return enforced[app];
    }
}
