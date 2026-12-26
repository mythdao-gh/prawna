// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title IDataCommitment — the pluggable commitment-scheme seam.
///
/// The registry knows only this interface. One deployment per scheme; the
/// registry maps a scheme id to its implementation.
///
/// A scheme declares which of two shapes it is:
///   - **blob-anchored** (`isBlobAnchored == true`): the commitment *is* the
///     blob's versioned hash (`0x01 || sha256(kzgCommitment)[1:]`), so the EVM
///     itself already binds the commitment to the published blob;
///   - **proof-bound** (`isBlobAnchored == false`): the commitment lives inside
///     a proof (e.g. a post-quantum sha256 Merkle root) and a separate proof
///     binds it to the blob's versioned hash. Availability for a proof-bound
///     scheme cannot come from the EVM, so it comes from an attestation of
///     `BlobLib.availabilityStatement`.
interface IDataCommitment {
    /// `keccak256("mythdao.scheme." ++ name ++ ".v" ++ version)`.
    function schemeId() external pure returns (bytes32);

    /// True when the commitment is the blob's versioned hash, so no extra proof
    /// is needed to bind it to the published blob.
    function isBlobAnchored() external pure returns (bool);

    /// Is `opening` valid proof that `leaf` is the element at `index` under
    /// `commitment`?
    ///
    /// `opening` is scheme-defined and opaque to the registry. It is `calldata`
    /// so a scheme can read it without copying (a Merkle path can be long).
    function verifyOpening(
        bytes32 commitment,
        uint256 index,
        bytes32 leaf,
        bytes calldata opening
    ) external view returns (bool ok);
}
