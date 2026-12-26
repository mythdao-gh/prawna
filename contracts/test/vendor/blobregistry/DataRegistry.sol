// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {BlobLib} from "./BlobLib.sol";
import {IDataCommitment} from "./IDataCommitment.sol";

/// @notice Minimal read surface of `attest`'s AttestationHub, resolved by name so
///         this package carries no import on the attest directory.
interface IAttestationHub {
    function isAttested(bytes32 programId, bytes32 statementDigest) external view returns (bool);
}

/// @title DataRegistry — the canonical record of a data commitment, and the only
///        place that answers "is this data available?".
///
/// Publishing is permissionless and costs one transaction; the record holds what
/// the EVM can see (`blobhash(i)` of the publishing tx) plus an optional
/// permanent archive location. Availability is the OR of three routes:
///
///   - **viaBlob** (blob-anchored schemes only): the record's versioned hash is
///     non-zero and equals the commitment — the EVM itself bound them;
///   - **viaProof** (proof-bound schemes only): an attestation of
///     `availabilityStatement(schemeId, commitment, blobVersionedHash)` exists in
///     the configured hub;
///   - **viaArchive**: a permanent location was recorded.
///
/// Blobs are pruned after ~18 days (4096 epochs); `availableUntil` records the
/// horizon as a block hint and `archiveURI` the permanent copy, if any.
contract DataRegistry {
    struct Record {
        bytes32 schemeId;
        bytes32 commitment; // scheme-native
        bytes32 blobVersionedHash; // blobhash(i) of the publishing tx, or 0
        address publisher;
        uint64 publishedAt;
        uint64 availableUntil; // block hint for the blob DA horizon
        string archiveURI; // optional permanent location, "" if none
        bool exists;
    }

    /// @notice The attestation hub consulted for proof-bound availability.
    ///         Zero = only blob-anchored and archive routes are available.
    IAttestationHub public hub;
    address public owner;

    /// @notice Registered schemes.
    mapping(bytes32 schemeId => IDataCommitment) public schemeOf;
    /// @notice commitmentId => record.
    mapping(bytes32 commitmentId => Record) private _records;

    event SchemeSet(bytes32 indexed schemeId, address indexed scheme);
    event HubSet(address indexed hub);
    event Published(
        bytes32 indexed commitmentId,
        bytes32 indexed schemeId,
        bytes32 commitment,
        bytes32 blobVersionedHash,
        address publisher,
        string archiveURI
    );

    error NotOwner();
    error UnknownScheme(bytes32 schemeId);
    error CommitmentAlreadyPublished(bytes32 commitmentId);
    error BlobUnavailable(uint256 blobIndex);
    error BlobMismatch(bytes32 commitment, bytes32 blobVersionedHash);
    error EmptyCommitment();

    constructor(address owner_) {
        owner = owner_ == address(0) ? msg.sender : owner_;
    }

    function setScheme(IDataCommitment scheme) external {
        if (msg.sender != owner) revert NotOwner();
        bytes32 id = scheme.schemeId();
        schemeOf[id] = scheme;
        emit SchemeSet(id, address(scheme));
    }

    function setHub(IAttestationHub hub_) external {
        if (msg.sender != owner) revert NotOwner();
        hub = hub_;
        emit HubSet(address(hub_));
    }

    /// @notice Publish a commitment. Reads `blobhash(blobIndex)` from the CURRENT
    ///         transaction, so a run inside a plain tx (no blob) reads 0 at every
    ///         index — a publish that names a blob index without attaching one is
    ///         rejected, so nobody can claim DA they did not pay for.
    ///
    /// @param blobIndex which blob of this transaction carries the data (0 is the
    ///        first). Pass `type(uint256).max` for "no blob": a record that is only
    ///        available through an archive or a proof-bound attestation.
    function publish(
        bytes32 schemeId,
        bytes32 commitment,
        uint256 blobIndex,
        string calldata archiveURI
    ) external returns (bytes32 id) {
        IDataCommitment scheme = schemeOf[schemeId];
        if (address(scheme) == address(0)) revert UnknownScheme(schemeId);
        if (commitment == bytes32(0)) revert EmptyCommitment();

        id = BlobLib.commitmentId(schemeId, commitment);
        if (_records[id].exists) revert CommitmentAlreadyPublished(id);

        bytes32 vh;
        if (blobIndex != type(uint256).max) {
            vh = BlobLib.blobHash(blobIndex);
            if (vh == bytes32(0)) revert BlobUnavailable(blobIndex);
            // A blob-anchored commitment IS the versioned hash; if a blob was
            // attached it must be this one, or the record would claim a blob that
            // does not carry the committed data.
            if (scheme.isBlobAnchored() && vh != commitment) revert BlobMismatch(commitment, vh);
        }

        uint256 horizon = block.number + BlobLib.BLOB_DA_HORIZON_BLOCKS;
        _records[id] = Record({
            schemeId: schemeId,
            commitment: commitment,
            blobVersionedHash: vh,
            publisher: msg.sender,
            publishedAt: uint64(block.number),
            availableUntil: uint64(horizon),
            archiveURI: archiveURI,
            exists: true
        });
        emit Published(id, schemeId, commitment, vh, msg.sender, archiveURI);
    }

    function recordOf(bytes32 commitmentId) external view returns (Record memory) {
        return _records[commitmentId];
    }

    /// @notice Is this data available? See the contract header for the three routes.
    function isAvailable(bytes32 commitmentId) external view returns (bool) {
        return _availability(commitmentId).available;
    }

    /// @notice Availability split by route, for callers that need to know whether
    ///         a record is held up by a proof or an archive.
    function availabilityOf(bytes32 commitmentId)
        external
        view
        returns (bool available, bool viaBlob, bool viaProof, bool viaArchive)
    {
        Availability memory a = _availability(commitmentId);
        return (a.available, a.viaBlob, a.viaProof, a.viaArchive);
    }

    struct Availability {
        bool available;
        bool viaBlob;
        bool viaProof;
        bool viaArchive;
    }

    function _availability(bytes32 commitmentId) internal view returns (Availability memory a) {
        Record storage r = _records[commitmentId];
        if (!r.exists) return a;
        IDataCommitment scheme = schemeOf[r.schemeId];

        // Blob DA is temporary: past the horizon (4096 epochs * 32 slots) the
        // blob is pruned, so a blob or proof route no longer means "available".
        // prawna's BlobGate applies the same check consumer-side with maxAge =
        // half the retention window; here the horizon is the full window, the
        // hard stop.
        bool withinHorizon = block.number <= uint256(r.availableUntil);

        if (scheme.isBlobAnchored()) {
            a.viaBlob = withinHorizon && r.blobVersionedHash != bytes32(0)
                && r.blobVersionedHash == r.commitment;
        } else {
            a.viaProof = withinHorizon && _isProofBound(r);
        }
        a.viaArchive = bytes(r.archiveURI).length != 0;
        a.available = a.viaBlob || a.viaProof || a.viaArchive;
    }

    function _isProofBound(Record storage r) internal view returns (bool) {
        address h = address(hub);
        if (h == address(0) || r.blobVersionedHash == bytes32(0)) return false;
        bytes32 stmt = BlobLib.availabilityStatement(r.schemeId, r.commitment, r.blobVersionedHash);
        (bool ok, bytes memory ret) = h.staticcall(
            abi.encodeWithSelector(IAttestationHub.isAttested.selector, r.schemeId, stmt)
        );
        if (!ok || ret.length < 32) return false;
        return abi.decode(ret, (bool));
    }
}
