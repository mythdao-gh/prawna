// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {ChunkLib} from "./ChunkLib.sol";

/// @title PrawnaGateway — upgradeable on-chain module server (PLAN.md R-4).
/// @notice UUPS-style upgradeable logic contract behind an ERC-1967 proxy.
/// A single transferable owner can publish chunks and upgrade. Serving is
/// EIP-5219 `request` (web3:// browsers) plus a cheaper `fetch` for the
/// loader's EIP-1193 chain provider.
///
/// Chunk layout: a chunk (one loader module) may exceed the 24KB code limit,
/// so it is split into pieces. Piece i of chunk `id` lives at CREATE2 salt
/// keccak256(abi.encodePacked(id, uint256(i))). `fetch`/`request` walk
/// pieces until a missing one, concatenating payloads — no on-chain index.
contract PrawnaGateway {
    // ERC-1967 implementation slot (this contract is the logic; the proxy
    // stores the implementation address, we only gate upgrades here)
    struct KeyValue {
        string key;
        string value;
    }

    address public owner;
    /// keccak256 of the current implementation address, bumped on upgrade —
    /// lets the loader detect a gateway upgrade mid-session.
    uint256 public version;

    event Published(bytes32 indexed salt, address indexed piece, uint256 size);
    event Upgraded(address indexed implementation, uint256 version);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    error NotOwner();
    error EmptyResource();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    /// @notice Proxy initializer: the proxy constructor delegatecalls this so
    /// ownership lands in the PROXY's storage (a logic constructor only sets
    /// the logic's own storage, which the proxy never reads).
    function initialize(address initialOwner) external {
        require(owner == address(0), "PrawnaGateway: already initialized");
        owner = initialOwner;
        emit OwnershipTransferred(address(0), initialOwner);
    }

    /// @notice UUPS upgrade authorization. The proxy performs the slot
    /// update; this contract checks ownership and bumps the version.
    function authorizeUpgrade(address implementation) external onlyOwner {
        version += 1;
        emit Upgraded(implementation, version);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }

    /// @notice Publish one piece. Salt is chosen by the publisher (the
    /// deterministic piece salt of a chunk id); publishing the same salt
    /// twice reverts (CREATE2 collision), which makes updates chunk-granular:
    /// only changed chunks get new ids and thus new salts.
    function publish(bytes32 salt, bytes calldata data) external onlyOwner returns (address piece) {
        piece = ChunkLib.deployPiece(salt, data);
        pieces[salt] = piece;
        emit Published(salt, piece, data.length);
    }

    /// @notice The piece address for a salt, deployed or not.
    function pieceAddressOf(bytes32 salt, bytes calldata data) external view returns (address) {
        return ChunkLib.pieceAddress(address(this), salt, ChunkLib.initcodeHash(data));
    }

    /// @notice Fetch a full chunk by id: concatenate every piece deployed at
    /// the deterministic piece salts, stopping at the first gap.
    function fetch(bytes32 id) external view returns (bytes memory out) {
        out = _readChunk(id);
    }

    function _readChunk(bytes32 id) internal view returns (bytes memory out) {
        // first pass: total size (also validates the chunk exists)
        uint256 total = 0;
        for (uint256 i = 0;; i++) {
            address piece = _pieceOf(id, i);
            uint256 size = ChunkLib.pieceSize(piece);
            if (size == 0) break;
            total += size;
        }
        require(total > 0, "PrawnaGateway: unknown chunk");
        out = new bytes(total);
        uint256 offset = 0;
        for (uint256 i = 0;; i++) {
            address piece = _pieceOf(id, i);
            uint256 size = ChunkLib.pieceSize(piece);
            if (size == 0) break;
            assembly {
                extcodecopy(piece, add(add(out, 0x20), offset), 1, size)
            }
            offset += size;
        }
    }

    function _pieceOf(bytes32 id, uint256 index) internal view returns (address) {
        // the publisher computes piece salts the same way off-chain
        bytes32 salt = keccak256(abi.encodePacked(id, index));
        return pieces[salt];
    }

    /// salt -> deployed piece address (set by publish)
    mapping(bytes32 => address) public pieces;

    // -- EIP-5219 ----------------------------------------------------------

    /// @notice EIP-5219 request: `resource[0]` is the 64-hex chunk id, or
    /// empty for the bootstrap chunk (id 0). Responds 200 with the chunk
    /// bytes as body; `content-encoding: gzip` when the stored payload is
    /// gzip (the publisher names those chunks with a `.gz` suffix id).
    function request(string[] memory resource, KeyValue[] memory)
        external
        view
        returns (uint16 statusCode, string memory body, KeyValue[] memory headers)
    {
        if (resource.length == 0) revert EmptyResource();
        bytes memory path = bytes(resource[0]);
        bytes32 id = path.length == 0 ? bytes32(0) : _parseHexId(resource[0]);
        bytes memory data = _readChunk(id);
        statusCode = 200;
        body = string(data);
        headers = new KeyValue[](2);
        headers[0] = KeyValue("content-type", "text/javascript");
        headers[1] = KeyValue("content-encoding", _looksGzip(data) ? "gzip" : "identity");
    }

    function _looksGzip(bytes memory data) internal pure returns (bool) {
        return data.length >= 2 && data[0] == 0x1f && data[1] == 0x8b;
    }

    function _parseHexId(string memory s) internal pure returns (bytes32 out) {
        bytes memory b = bytes(s);
        require(b.length == 64, "PrawnaGateway: bad chunk id");
        for (uint256 i = 0; i < 64; i++) {
            uint8 c = uint8(b[i]);
            uint8 nibble = c >= 48 && c <= 57
                ? c - 48
                : c >= 97 && c <= 102
                    ? c - 87
                    : c >= 65 && c <= 70 ? c - 55 : uint8(0xff);
            require(nibble != 0xff, "PrawnaGateway: bad hex");
            out |= bytes32(uint256(nibble)) << (252 - i * 4);
        }
    }
}
