// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title ChunkLib — content storage as contract code (SSTORE2-style).
/// @notice A piece contract's runtime code is `0x00 ++ data`: the STOP byte
/// prefix keeps the data non-executable, and readers use EXTCODECOPY.
library ChunkLib {
    /// @notice Deploy `data` as a piece contract under CREATE2 `salt`.
    /// @dev Initcode: [PUSH2 len][DUP1][PUSH1 0x0d][PUSH0][CODECOPY]
    ///      [PUSH2 len][PUSH0][RETURN] ++ 0x00 ++ data
    ///      (13-byte prefix; runtime = STOP ++ data, len = 1 + data.length)
    function deployPiece(bytes32 salt, bytes memory data) internal returns (address addr) {
        uint256 len = data.length + 1;
        require(len <= 24576, "ChunkLib: piece exceeds 24KB code limit");
        bytes memory initcode = abi.encodePacked(
            hex"61",
            uint16(len),
            hex"80",
            hex"60",
            hex"0d",
            hex"5f",
            hex"39",
            hex"61",
            uint16(len),
            hex"5f",
            hex"f3",
            hex"00",
            data
        );
        assembly {
            addr := create2(0, add(initcode, 0x20), mload(initcode), salt)
            if iszero(addr) { revert(0, 0) }
        }
    }

    /// @notice O-6(b): deploy a piece with `create` instead of `create2`.
    /// CREATE2 pays 6 gas per initcode byte extra (a 23.5KB piece costs
    /// ~140k gas more, ~$0.24); use this when the piece address does not
    /// need to be predictable (O-1 stores the address, not a salt). Saves
    /// ~2.9% of the piece deploy cost.
    function deployPiecePlain(bytes memory data) internal returns (address addr) {
        uint256 len = data.length + 1;
        require(len <= 24576, "ChunkLib: piece exceeds 24KB code limit");
        bytes memory initcode = abi.encodePacked(
            hex"61",
            uint16(len),
            hex"80",
            hex"60",
            hex"0d",
            hex"5f",
            hex"39",
            hex"61",
            uint16(len),
            hex"5f",
            hex"f3",
            hex"00",
            data
        );
        assembly {
            addr := create(0, add(initcode, 0x20), mload(initcode))
            if iszero(addr) { revert(0, 0) }
        }
    }

    /// @notice Deterministic address of a piece deployed by `deployer`.
    function pieceAddress(address deployer, bytes32 salt, bytes32 initcodeHash)
        internal
        pure
        returns (address)
    {
        return address(
            uint160(
                uint256(
                    keccak256(abi.encodePacked(hex"ff", deployer, salt, initcodeHash))
                )
            )
        );
    }

    /// @notice Hash of the initcode for `data`, matching deployPiece.
    function initcodeHash(bytes memory data) internal pure returns (bytes32) {
        uint256 len = data.length + 1;
        return keccak256(
            abi.encodePacked(
                hex"61",
                uint16(len),
                hex"80",
                hex"60",
                hex"0d",
                hex"5f",
                hex"39",
                hex"61",
                uint16(len),
                hex"5f",
                hex"f3",
                hex"00",
                data
            )
        );
    }

    /// @notice Read the data payload of a piece contract (skips the STOP byte).
    function readPiece(address piece) internal view returns (bytes memory data) {
        uint256 size;
        assembly {
            size := extcodesize(piece)
        }
        require(size > 0, "ChunkLib: no piece at address");
        data = new bytes(size - 1);
        assembly {
            extcodecopy(piece, add(data, 0x20), 1, sub(size, 1))
        }
    }

    /// @notice Byte size of a piece's payload, or 0 when nothing is deployed.
    function pieceSize(address piece) internal view returns (uint256 size) {
        assembly {
            size := extcodesize(piece)
        }
        return size == 0 ? 0 : size - 1;
    }
}
