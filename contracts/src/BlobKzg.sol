// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title BlobKzg — in-EVM EIP-4844 blob KZG proof verification.
/// @notice Verifies that a blob is the evaluation-form polynomial committed by
/// `commitment`, and that `proof` opens it at the Fiat–Shamir challenge derived
/// from (blob, commitment). Only EVM precompiles and `mulmod` are used — no
/// zkVM, no trusted setup beyond the EIP-4844 point-evaluation precompile's
/// own G2 point:
///
///   1. challenge z = uint256(sha256("FSBLOBVERIFY_V1_" || be64(0) ||
///                                  be64(4096) || blob || commitment))
///      mod BLS_MODULUS  (SHA-256 precompile, 0x02) — c-kzg's `compute_challenge`;
///   2. evaluation y = p(z) by barycentric interpolation over the 4096 roots of
///      unity (root_i = OMEGA^bitrev12(i)), using `mulmod` and one modular
///      inversion via the modexp precompile (0x05) — c-kzg's
///      `evaluate_polynomial_in_evaluation_form`;
///   3. the KZG opening check via the EIP-4844 point-evaluation precompile
///      (0x0a) with (versioned_hash, z, y, commitment, proof), which also
///      enforces versioned_hash == 0x01 || sha256(commitment)[1:].
///
/// Reference: c-kzg-4844 `eip4844/eip4844.c` (`verify_blob_kzg_proof`,
/// `compute_challenge`, `evaluate_polynomial_in_evaluation_form`).
library BlobKzg {
    /// BLS12-381 scalar field modulus r.
    uint256 internal constant BLS_MODULUS =
        0x73eda753299d7d483339d80809a1d80553bda402fffe5bfeffffffff00000001;
    /// 4096th root of unity: OMEGA = 7^{(r-1)/8192 * 2} — i.e. root of order 8192 squared.
    uint256 internal constant OMEGA =
        0x564c0a11a0f704f4fc3e8acfe0f8245f0ad1347b378fbf96e206da11a5d36306;
    /// OMEGA^{-1} = OMEGA^4095.
    uint256 internal constant OMEGA_INV =
        0x391b2856c609b4784ae25ffab9dc59865046d17864183203961a252dd8543362;
    /// 4096^{-1} mod r.
    uint256 internal constant INV_FIELD_ELEMENTS =
        0x73e66878b46ae3705eb6a46a89213de7d3686828bfce5c19400fffff00100001;

    uint256 internal constant FIELD_ELEMENTS_PER_BLOB = 4096;
    uint256 internal constant BYTES_PER_BLOB = 131072;
    uint256 internal constant BYTES_PER_COMMITMENT = 48;
    uint256 internal constant BYTES_PER_PROOF = 48;

    /// Fiat–Shamir header: "FSBLOBVERIFY_V1_" ++ be64(0) ++ be64(4096).
    bytes32 internal constant CHALLENGE_HEADER =
        0x4653424c4f425645524946595f56315f00000000000000000000000000001000;

    error BadLength();
    error PrecompileFailed();
    error InvalidProof();

    /// @notice Verify an EIP-4844 blob KZG proof.
    /// @param blob       the blob: 4096 32-byte big-endian field elements (131072 bytes)
    /// @param commitment the 48-byte compressed G1 KZG commitment
    /// @param proof      the 48-byte compressed G1 KZG proof
    /// @return vh        the commitment's versioned hash; reverts if the proof is invalid.
    function verifyBlobKzgProof(
        bytes calldata blob,
        bytes calldata commitment,
        bytes calldata proof
    ) internal view returns (bytes32 vh) {
        if (
            blob.length != BYTES_PER_BLOB ||
            commitment.length != BYTES_PER_COMMITMENT ||
            proof.length != BYTES_PER_PROOF
        ) revert BadLength();

        vh = versionedHash(commitment);
        uint256 z = challenge(blob, commitment);
        uint256 y = evaluate(blob, z);
        pointEvaluation(vh, z, y, commitment, proof);
    }

    /// @notice versioned_hash = 0x01 || sha256(commitment)[1:].
    function versionedHash(bytes calldata commitment) internal view returns (bytes32 vh) {
        bytes32 h;
        bool ok;
        assembly {
            let ptr := mload(0x40)
            calldatacopy(ptr, commitment.offset, 48)
            ok := staticcall(100000, 0x02, ptr, 48, ptr, 32)
            h := mload(ptr)
        }
        if (!ok) revert PrecompileFailed();
        vh = bytes32((uint256(h) & ~(uint256(0xff) << 248)) | (uint256(0x01) << 248));
    }

    /// @notice Fiat–Shamir blob challenge (c-kzg `compute_challenge`), reduced mod r.
    function challenge(bytes calldata blob, bytes calldata commitment)
        internal
        view
        returns (uint256 z)
    {
        uint256 len = 32 + BYTES_PER_BLOB + BYTES_PER_COMMITMENT;
        bytes32 h;
        bool ok;
        assembly {
            let ptr := mload(0x40)
            mstore(ptr, 0x4653424c4f425645524946595f56315f00000000000000000000000000001000)
            calldatacopy(add(ptr, 32), blob.offset, 131072)
            calldatacopy(add(ptr, 131104), commitment.offset, 48)
            ok := staticcall(100000, 0x02, ptr, len, ptr, 32)
            h := mload(ptr)
        }
        if (!ok) revert PrecompileFailed();
        z = uint256(h) % BLS_MODULUS;
    }

    /// @notice Evaluate the blob polynomial at `z` (c-kzg
    /// `evaluate_polynomial_in_evaluation_form`): barycentric interpolation over
    /// the 4096 roots of unity with one modular inversion.
    ///
    /// Element i of the blob is the evaluation at root_i = OMEGA^bitrev12(i), so
    /// walking j = 0..4095 in natural order (w_j = OMEGA^j) reads element
    /// bitrev12(j) — no roots array is needed.
    function evaluate(bytes calldata blob, uint256 z) internal view returns (uint256 y) {
        uint256 modR = BLS_MODULUS;
        assembly {
            let blobOffset := blob.offset
            function br12(x) -> r {
                r := or(shl(1, and(x, 0x5555)), shr(1, and(x, 0xaaaa)))
                r := or(shl(2, and(r, 0x3333)), shr(2, and(r, 0xcccc)))
                r := or(shl(4, and(r, 0x0f0f)), shr(4, and(r, 0xf0f0)))
                r := shr(4, or(shl(8, and(r, 0x00ff)), shr(8, and(r, 0xff00))))
            }
            function omegaPow(e, m) -> r {
                r := 1
                let b := 0x564c0a11a0f704f4fc3e8acfe0f8245f0ad1347b378fbf96e206da11a5d36306
                for { } gt(e, 0) { e := shr(1, e) } {
                    if and(e, 1) { r := mulmod(r, b, m) }
                    b := mulmod(b, b, m)
                }
            }

            let omega := 0x564c0a11a0f704f4fc3e8acfe0f8245f0ad1347b378fbf96e206da11a5d36306
            let omegaInv := 0x391b2856c609b4784ae25ffab9dc59865046d17864183203961a252dd8543362
            // pref[j] at mload(0x40): 4097 words; reserve them first
            let pref := mload(0x40)
            mstore(0x40, add(pref, mul(4097, 32)))

            let w := 1
            let acc := 1
            for { let j := 0 } lt(j, 4096) { j := add(j, 1) } {
                mstore(add(pref, shl(5, j)), acc)
                let diff := sub(z, w)
                if lt(z, w) { diff := add(diff, modR) }
                acc := mulmod(acc, diff, modR)
                w := mulmod(w, omega, modR)
            }
            mstore(add(pref, shl(5, 4096)), acc)

            switch acc
            case 0 {
                // z is a root of unity: p(z) is the blob element at that root
                w := 1
                for { let j := 0 } lt(j, 4096) { j := add(j, 1) } {
                    if eq(w, z) {
                        y := calldataload(add(blobOffset, shl(5, br12(j))))
                        break
                    }
                    w := mulmod(w, omega, modR)
                }
            }
            default {
                // invD = acc^{r-2} mod r via the modexp precompile (0x05)
                let ptr := mload(0x40)
                mstore(ptr, 32)
                mstore(add(ptr, 32), 32)
                mstore(add(ptr, 64), 32)
                mstore(add(ptr, 96), acc)
                mstore(add(ptr, 128), sub(modR, 2))
                mstore(add(ptr, 160), modR)
                if iszero(staticcall(200000, 0x05, ptr, 192, ptr, 32)) { revert(0, 0) }
                let invD := mload(ptr)

                let suffix := 1
                let sum := 0
                // walk j = 4095 .. 0 (w_j = OMEGA^j)
                w := omegaPow(4095, modR)
                for { let j := 4096 } gt(j, 0) { j := sub(j, 1) } {
                    let jj := sub(j, 1)
                    let p := calldataload(add(blobOffset, shl(5, br12(jj))))
                    let diff := sub(z, w)
                    if lt(z, w) { diff := add(diff, modR) }
                    let dj := mulmod(mload(add(pref, shl(5, jj))), suffix, modR)
                    sum := addmod(sum, mulmod(mulmod(p, w, modR), dj, modR), modR)
                    suffix := mulmod(suffix, diff, modR)
                    w := mulmod(w, omegaInv, modR)
                }

                // y = (z^4096 - 1) * 4096^{-1} * D^{-1} * sum
                let zn := z
                for { let k := 0 } lt(k, 12) { k := add(k, 1) } { zn := mulmod(zn, zn, modR) }
                let zn1 := sub(zn, 1)
                if lt(zn, 1) { zn1 := add(zn1, modR) }
                y := mulmod(
                    mulmod(
                        mulmod(
                            zn1,
                            0x73e66878b46ae3705eb6a46a89213de7d3686828bfce5c19400fffff00100001,
                            modR
                        ),
                        invD,
                        modR
                    ),
                    sum,
                    modR
                )
            }
        }
    }

    /// @notice EIP-4844 point-evaluation precompile (0x0a): reverts unless the
    /// KZG proof opens `commitment` at (z, y) and `vh` is its versioned hash.
    /// The gas forwarded is capped so an invalid proof cannot burn all gas.
    function pointEvaluation(
        bytes32 vh,
        uint256 z,
        uint256 y,
        bytes calldata commitment,
        bytes calldata proof
    ) internal view {
        bool ok;
        assembly {
            let ptr := mload(0x40)
            mstore(ptr, vh)
            mstore(add(ptr, 32), z)
            mstore(add(ptr, 64), y)
            calldatacopy(add(ptr, 96), commitment.offset, 48)
            calldatacopy(add(ptr, 144), proof.offset, 48)
            ok := staticcall(200000, 0x0a, ptr, 192, ptr, 64)
        }
        if (!ok) revert InvalidProof();
    }
}
