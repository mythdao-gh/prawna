// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title BlobLib — EIP-4844 constants and the canonical digest set.
///
/// The commit/availability digests are mirrored in JS (`js/index.mjs`) and Rust
/// (`rust/blobs-core`); a pinned cross-language vector guards all three, the
/// same pattern `attest` uses for `batchDigest`.
///
/// Two layers, deliberately separate:
///   - **transport**: the blob itself (131072 bytes, published in a type-3 tx),
///     referenced from the EVM only by `blobhash(i)`;
///   - **commitment**: whatever a scheme says (`commitmentId`), which a scheme
///     may bind to the blob either directly (blob-anchored: the versioned hash
///     *is* the commitment) or by a proof (proof-bound, e.g. a PQ Merkle root).
library BlobLib {
    // ── EIP-4844 parameters ────────────────────────────────────────────────
    uint256 internal constant FIELD_ELEMENTS_PER_BLOB = 4096;
    uint256 internal constant BYTES_PER_FIELD_ELEMENT = 32;
    uint256 internal constant BYTES_PER_BLOB = FIELD_ELEMENTS_PER_BLOB * BYTES_PER_FIELD_ELEMENT;

    /// Version byte for a KZG versioned hash: `0x01 || sha256(commitment)[1:]`.
    bytes32 internal constant VERSIONED_HASH_VERSION_KZG = 0x0100000000000000000000000000000000000000000000000000000000000000;

    /// BLS12-381 scalar field modulus.
    uint256 internal constant BLS_MODULUS =
        52435875175126190479447740508185965837690552500527637822603658699938581184513;

    /// The 4096th root of unity over BLS12-381 Fr, from the consensus spec:
    /// `PRIMITIVE_ROOT_OF_UNITY(7) ^ ((BLS_MODULUS - 1) / 4096) mod BLS_MODULUS`.
    /// Exact order 4096 (`w^4096 == 1`, `w^2048 != 1`), so `w^index` is the
    /// evaluation point of blob element `index` under the blobs' evaluation form.
    uint256 internal constant ROOT_OF_UNITY_4096 =
        39033254847818212395286706435128746857159659164139250548781411570340225835782;

    /// ~18 days of blob availability: 4096 epochs * 32 slots.
    uint64 internal constant BLOB_DA_HORIZON_BLOCKS = 4096 * 32;

    // ── digest domain tags ─────────────────────────────────────────────────
    bytes32 internal constant COMMITMENT_DOMAIN = keccak256("mythdao.commit.v1");
    bytes32 internal constant AVAILABILITY_DOMAIN = keccak256("mythdao.blob.binding.v1");

    /// `keccak256("mythdao.scheme." ++ name ++ ".v" ++ version)`.
    function schemeDomain(string memory name, uint256 version) internal pure returns (bytes32) {
        return keccak256(abi.encodePacked("mythdao.scheme.", name, ".v", _u8(version)));
    }

    // ── EVM blob surface ───────────────────────────────────────────────────

    /// `blobhash(index)` (0x49, Cancun+). Out-of-range is 0, so a plain tx
    /// claiming DA at any index reads 0 and cannot pass a blob-anchored check.
    function blobHash(uint256 index) internal view returns (bytes32 h) {
        assembly {
            h := blobhash(index)
        }
    }

    /// `block.blobbasefee` (0x4a).
    function blobBaseFee() internal view returns (uint256) {
        return block.blobbasefee;
    }

    /// `0x01 || sha256(kzgCommitment)[1:]` — the EIP-4844 versioned hash.
    /// `kzgCommitment` is the 48-byte compressed G1 point.
    function versionedHash(bytes memory kzgCommitment) internal pure returns (bytes32) {
        require(kzgCommitment.length == 48, "kzg commitment length");
        bytes32 d = sha256(kzgCommitment);
        uint256 lo = uint256(d) & ((uint256(1) << 248) - 1);
        return bytes32(uint256(VERSIONED_HASH_VERSION_KZG) | lo);
    }

    // ── canonical digests ──────────────────────────────────────────────────

    /// The record key: a commitment under a scheme.
    function commitmentId(bytes32 schemeId, bytes32 commitment) internal pure returns (bytes32) {
        return keccak256(abi.encode(COMMITMENT_DOMAIN, schemeId, commitment));
    }

    /// The statement an availability proof must attest when a scheme is
    /// proof-bound: "the blob named by `blobVersionedHash` holds data whose
    /// commitment under this scheme is `commitment`".
    function availabilityStatement(bytes32 schemeId, bytes32 commitment, bytes32 blobVersionedHash)
        internal
        pure
        returns (bytes32)
    {
        return keccak256(abi.encode(AVAILABILITY_DOMAIN, schemeId, commitment, blobVersionedHash));
    }

    // ── field arithmetic ───────────────────────────────────────────────────

    /// `base^exponent mod BLS_MODULUS`, via the modexp precompile (0x05).
    function modExp(uint256 base, uint256 exponent) internal view returns (uint256 result) {
        bytes memory input = abi.encode(uint256(32), uint256(32), uint256(32), base, exponent, BLS_MODULUS);
        (bool ok, bytes memory out) = address(0x05).staticcall(input);
        require(ok, "modexp failed");
        result = abi.decode(out, (uint256));
    }

    /// The evaluation point of blob element `index`: `ROOT_OF_UNITY^index`.
    function evaluationPoint(uint256 index) internal view returns (uint256) {
        require(index < FIELD_ELEMENTS_PER_BLOB, "index out of range");
        return modExp(ROOT_OF_UNITY_4096, index);
    }

    function _u8(uint256 v) private pure returns (string memory) {
        if (v == 0) return "0";
        uint256 n = v;
        uint256 len;
        while (n != 0) {
            n /= 10;
            len++;
        }
        bytes memory b = new bytes(len);
        while (v != 0) {
            b[--len] = bytes1(uint8(48 + v % 10));
            v /= 10;
        }
        return string(b);
    }
}
