// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {BlobKzg} from "../src/BlobKzg.sol";

/// Gas measurement for the in-EVM blob KZG verifier.
contract BlobKzgGasTest {
    bytes constant COMMITMENT =
        hex"A3C9330A06642467615C00EF352B887068536B670FD7BDAE362414D378CF1B3A88FE3EB4264A88612814AECF8FD6ACFC";
    bytes constant PROOF =
        hex"989736AB512D1B159D388E5187B68554DEDE1E48257E1DE7B6959F58C61CA004390493B0E399C852241928993A2CDD1C";

    function _blob() internal pure returns (bytes memory blob) {
        blob = new bytes(131072);
        for (uint256 i = 0; i < 4096; i++) {
            uint256 v = i + 1;
            assembly { mstore(add(add(blob, 32), mul(i, 32)), v) }
        }
    }

    function test_gas() public {
        bytes memory blob = _blob();
        uint256 g0 = gasleft();
        bytes32 vh = this.verifyExternal(blob, COMMITMENT, PROOF);
        uint256 used = g0 - gasleft();
        emit log_named_uint("verifyBlobKzgProof gas", used);
        assert(vh != bytes32(0));
        // invalid proof must not burn gas (precompile gas is capped)
        bytes memory bad = PROOF;
        bad[47] = bytes1(uint8(bad[47]) ^ 1);
        uint256 g1 = gasleft();
        try this.verifyExternal(blob, COMMITMENT, bad) returns (bytes32) {
            revert("should revert");
        } catch {}
        emit log_named_uint("invalid proof path gas", g1 - gasleft());
    }

    function verifyExternal(bytes calldata blob, bytes calldata c, bytes calldata p)
        external
        view
        returns (bytes32)
    {
        return BlobKzg.verifyBlobKzgProof(blob, c, p);
    }

    event log_named_uint(string key, uint256 value);
}
