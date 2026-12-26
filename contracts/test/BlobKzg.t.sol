// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {BlobKzg} from "../src/BlobKzg.sol";

/// Harness exposing the library internals for testing.
contract BlobKzgHarness {
    function verify(bytes calldata blob, bytes calldata commitment, bytes calldata proof)
        external
        view
        returns (bytes32)
    {
        return BlobKzg.verifyBlobKzgProof(blob, commitment, proof);
    }

    function challenge(bytes calldata blob, bytes calldata commitment) external view returns (uint256) {
        return BlobKzg.challenge(blob, commitment);
    }

    function evaluate(bytes calldata blob, uint256 z) external view returns (uint256) {
        return BlobKzg.evaluate(blob, z);
    }

    function versionedHash(bytes calldata commitment) external view returns (bytes32) {
        return BlobKzg.versionedHash(commitment);
    }
}

contract BlobKzgTest {
    BlobKzgHarness harness = new BlobKzgHarness();

    // Deterministic vector from kzg-wasm (c-kzg-4844): blob element i = i + 1,
    // i = 0..4095 (big-endian 32-byte field elements).
    bytes constant COMMITMENT =
        hex"A3C9330A06642467615C00EF352B887068536B670FD7BDAE362414D378CF1B3A88FE3EB4264A88612814AECF8FD6ACFC";
    bytes constant PROOF =
        hex"989736AB512D1B159D388E5187B68554DEDE1E48257E1DE7B6959F58C61CA004390493B0E399C852241928993A2CDD1C";
    bytes32 constant VHASH =
        0x01d50a91f3d499e2edd1fed6a705e0b3e0266a8f2d44762ef9914e69a01ec241;
    uint256 constant EXPECTED_Z =
        0x3f5a0e74a6e5a0649a2996a370a7ae917d46d38fc710f2ec06ed56ab3225e6c6;
    uint256 constant EXPECTED_Y =
        0x3dd497271da785c07d054bc43607de28b677428b910da23ddb99ffd111ca9054;

    function _blob() internal pure returns (bytes memory blob) {
        blob = new bytes(131072);
        for (uint256 i = 0; i < 4096; i++) {
            uint256 v = i + 1;
            assembly {
                mstore(add(add(blob, 32), mul(i, 32)), v)
            }
        }
    }

    function _commitmentBytes() internal pure returns (bytes memory c) {
        c = COMMITMENT;
    }

    function _proofBytes() internal pure returns (bytes memory p) {
        p = PROOF;
    }

    function test_challenge_matchesCkzg() public view {
        bytes memory blob = _blob();
        uint256 z = harness.challenge(blob, _commitmentBytes());
        assert(z == EXPECTED_Z);
    }

    function test_evaluateMatchesCkzg() public view {
        bytes memory blob = _blob();
        uint256 y = harness.evaluate(blob, EXPECTED_Z);
        assert(y == EXPECTED_Y);
    }

    function test_versionedHashMatches() public view {
        bytes32 vh = harness.versionedHash(_commitmentBytes());
        assert(vh == VHASH);
    }

    function test_verifyBlobKzgProof_acceptsRealProof() public view {
        bytes memory blob = _blob();
        bytes32 vh = harness.verify(blob, _commitmentBytes(), _proofBytes());
        assert(vh == VHASH);
    }

    function test_verifyRejectsTamperedProof() public {
        bytes memory blob = _blob();
        bytes memory proof = _proofBytes();
        proof[47] = bytes1(proof[47] ^ 0x01);
        (bool ok, ) = address(harness).staticcall(
            abi.encodeWithSignature(
                "verify(bytes,bytes,bytes)", blob, _commitmentBytes(), proof
            )
        );
        assert(!ok);
    }

    function test_verifyRejectsTamperedBlob() public {
        bytes memory blob = _blob();
        blob[32 + 31] = bytes1(blob[32 + 31] ^ 0x01); // first element 1 -> 0
        (bool ok, ) = address(harness).staticcall(
            abi.encodeWithSignature(
                "verify(bytes,bytes,bytes)", blob, _commitmentBytes(), _proofBytes()
            )
        );
        assert(!ok);
    }

    function test_verifyRejectsTamperedCommitment() public {
        bytes memory blob = _blob();
        bytes memory commitment = _commitmentBytes();
        commitment[47] = bytes1(commitment[47] ^ 0x01);
        (bool ok, ) = address(harness).staticcall(
            abi.encodeWithSignature(
                "verify(bytes,bytes,bytes)", blob, commitment, _proofBytes()
            )
        );
        assert(!ok);
    }

    function test_verifyRejectsBadLengths() public {
        bytes memory blob = new bytes(131071);
        (bool ok, ) = address(harness).staticcall(
            abi.encodeWithSignature(
                "verify(bytes,bytes,bytes)", blob, _commitmentBytes(), _proofBytes()
            )
        );
        assert(!ok);
    }
}
