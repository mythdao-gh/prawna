// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {ChunkLib} from "./ChunkLib.sol";
import {BlobKzg} from "./BlobKzg.sol";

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
    /// Bumped on upgrade (by authorizeUpgrade today, by a beacon core after a
    /// governance migration). NOTE: no client reads this today — the loader has
    /// no mid-session upgrade detection (checked: no read of `version()` in
    /// packages/loader or packages/e2e). It is a cheap upgrade signal a reader
    /// *could* watch; treat a stale value as unconstrained, not as proof the
    /// implementation is unchanged. Lives in storage slot 1 (don't move it).
    uint256 public version;

    /// O-1: the content anchor. keccak256(concat(entryId32, sha256_i...)) over
    /// the published chunk set (ids sorted ascending). The full payload lives
    /// off-chain (IPFS, user-supplied, ...); this 32-byte root is what the
    /// chain guarantees. An anchor of 0 means "no anchored payload".
    bytes32 public anchor;

    event Published(bytes32 indexed salt, address indexed piece, uint256 size);
    event AnchorSet(bytes32 indexed root);
    event BlobAnchorSet(bytes32 indexed root, uint256 blobCount);
    event BlobAnchorBlock(uint256 blockNumber);
    event BlobsReposted(bytes32 indexed root, uint256 count, uint256 blockNumber);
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

    /// @notice O-6: publish ALL pieces of one chunk in a single transaction.
    /// Same per-piece CREATE2 + mapping writes as N `publish` calls, but the
    /// 21k base transaction cost and per-call overhead are paid once. A chunk
    /// that splits into 10 pieces saves ~190k gas (~$0.32 at the pinned fee).
    function publishChunk(bytes32 id, bytes[] calldata data) external onlyOwner {
        for (uint256 i = 0; i < data.length; i++) {
            bytes32 salt = keccak256(abi.encodePacked(id, i));
            address piece = ChunkLib.deployPiece(salt, data[i]);
            pieces[salt] = piece;
            emit Published(salt, piece, data[i].length);
        }
    }

    /// @notice O-1: commit the content root of the off-chain payload. The
    /// root is keccak256(concat(entryId32, sha256_1..sha256_n)) with chunks
    /// sorted ascending by id — computed by the publisher, verified by the
    /// loader before any chunk is evaluated. Owner-gated like publish.
    function setAnchor(bytes32 root) external onlyOwner {
        anchor = root;
        emit AnchorSet(root);
    }

    // -- O-7: EIP-4844 blob payloads ------------------------------------

    /// @notice O-7: commit a payload stored in EIP-4844 blobs. The blob
    /// versioned hashes are read from the CURRENT transaction with
    /// `blobhash(i)` (EIP-4844), so the commitment is bound to the actual
    /// blobs of this tx rather than to publisher-supplied values. Replaces
    /// any previous blob payload.
    function setBlobAnchor(bytes32 root) external onlyOwner {
        delete _blobHashes;
        delete _blobBlocks;
        delete _blobLocations;
        uint256 n = _collectBlobHashes();
        require(n > 0, "PrawnaGateway: no blobs in tx");
        blobAnchor = root;
        _blobBlocks.push(block.number);
        emit BlobAnchorSet(root, n);
        emit BlobAnchorBlock(block.number);
    }

    /// @notice O-7: append the blobs of a follow-up blob transaction to the
    /// current blob payload. Needed when a payload needs more blobs than one
    /// transaction can carry (6 on Ethereum mainnet). The root must match the
    /// current `blobAnchor` so a partial payload cannot be slipped into an
    /// unrelated anchor.
    function extendBlobAnchor(bytes32 root) external onlyOwner {
        require(blobAnchor != bytes32(0) && root == blobAnchor, "PrawnaGateway: wrong blob anchor");
        uint256 n = _collectBlobHashes();
        require(n > 0, "PrawnaGateway: no blobs in tx");
        _blobBlocks.push(block.number);
        emit BlobAnchorSet(root, _blobHashes.length);
        emit BlobAnchorBlock(block.number);
    }

    /// @notice O-7: execution block numbers of the blob transactions (one
    /// entry per tx; parallel to the blob groups in `blobHashes`).Readers on
    /// a beacon API derive the slot from the block timestamp.
    function blobBlocks() external view returns (uint256[] memory) {
        return _blobBlocks;
    }

    /// @notice O-7: the blob versioned hashes of the current blob payload,
    /// in order. Each is the EIP-4844 `blobhash(i)` of the tx that carried
    /// the blob.
    function blobHashes() external view returns (bytes32[] memory) {
        return _blobHashes;
    }

    /// @notice O-7: number of blobs in the current blob payload.
    function blobCount() external view returns (uint256) {
        return _blobHashes.length;
    }

    /// @notice O-7: verify a blob against the on-chain blob commitment.
    /// Runs the EIP-4844 blob KZG proof check entirely in the EVM (SHA-256
    /// Fiat–Shamir challenge, barycentric evaluation via `mulmod`, and the
    /// 0x0a point-evaluation precompile). Returns the blob's versioned hash
    /// if it is one of the anchors committed by `setBlobAnchor` and the KZG
    /// proof is valid; reverts otherwise. This is the on-chain "this blob is
    /// the one the anchor committed to" check — no zkVM, no trusted blob
    /// source: anyone can post the blob and its 48-byte commitment + proof.
    function verifyBlob(bytes calldata blob, bytes calldata commitment, bytes calldata proof)
        external
        view
        returns (bytes32 vh)
    {
        vh = BlobKzg.verifyBlobKzgProof(blob, commitment, proof);
        require(_isAnchoredBlob(vh), "PrawnaGateway: blob not in anchor");
    }

    /// @notice O-7: whether `vh` is one of the versioned hashes committed by
    /// the current blob anchor.
    function isAnchoredBlob(bytes32 vh) external view returns (bool) {
        return _isAnchoredBlob(vh);
    }

    function _isAnchoredBlob(bytes32 vh) internal view returns (bool) {
        for (uint256 i = 0; i < _blobHashes.length; i++) {
            if (_blobHashes[i] == vh) return true;
        }
        return false;
    }

    /// @notice O-7 self-reposting: block number where blob `i` currently lives.
    function blobLocationOf(uint256 i) external view returns (uint256) {
        return _blobLocations[i];
    }

    /// @notice O-7 self-reposting: block numbers where each blob of the
    /// current payload was most recently carried, parallel to `blobHashes()`.
    function blobLocations() external view returns (uint256[] memory) {
        return _blobLocations;
    }

    /// @notice O-7 self-reposting: re-post the payload's blobs so they do not
    /// expire (EIP-4844 blobs are pruned after ~18 days). PERMISSIONLESS —
    /// anyone can keep a payload alive by paying blob gas.
    ///
    /// The blob commitment is a deterministic function of blob content, so
    /// re-posting the same bytes yields the same versioned hashes and the
    /// anchor (`blobAnchor` / `blobHashes`) is unchanged; only the location
    /// of the fresh copy is recorded. `indices[k]` names the payload blob
    /// that `blobhash(k)` of THIS transaction carries; the contract requires
    /// an exact match, so a caller can only point a location at a block that
    /// genuinely carries the committed blob. No trust in the caller is
    /// needed: bogus or partial posts simply revert.
    function repostBlobs(bytes32 root, uint256[] calldata indices) external {
        require(blobAnchor != bytes32(0) && root == blobAnchor, "PrawnaGateway: wrong blob anchor");
        uint256 n = indices.length;
        require(n > 0, "PrawnaGateway: no indices");
        for (uint256 k = 0; k < n; k++) {
            bytes32 h = blobhash(k);
            require(h != bytes32(0), "PrawnaGateway: missing blob");
            uint256 idx = indices[k];
            require(idx < _blobHashes.length, "PrawnaGateway: bad index");
            require(_blobHashes[idx] == h, "PrawnaGateway: blob hash mismatch");
            _blobLocations[idx] = block.number;
        }
        require(blobhash(n) == bytes32(0), "PrawnaGateway: extra blobs in tx");
        emit BlobAnchorBlock(block.number);
        emit BlobsReposted(root, n, block.number);
    }

    /// Collect blobhash(0..) of the current transaction into `_blobHashes`
    /// and record this block as each blob's location. `blobhash(i)` is 0 for
    /// out-of-range indices; a valid versioned hash always starts with
    /// version byte 0x01, so 0 ends the scan.
    function _collectBlobHashes() internal returns (uint256 n) {
        for (uint256 i = 0;; i++) {
            bytes32 h = blobhash(i);
            if (h == bytes32(0)) break;
            _blobHashes.push(h);
            _blobLocations.push(block.number);
            n++;
        }
    }

    /// @notice O-6(a): publish a fully-on-chain chunk with the manifest
    /// stored as ONE slot (address array under the chunk id) instead of one
    /// mapping slot per piece — saves ~20k gas per extra piece — and with
    /// `create` deployment (no CREATE2 initcode keccak, ~6 gas/initcode
    /// byte per piece). Pieces are split off-chain (the publisher sends
    /// bytes[] calldata, so no contract-side copy loop). Read back via
    /// `fetchAnchored`. Use this for small fully-on-chain dApps; `publish`
    /// + `publishChunk` remain for the salt-predictable path.
    function publishChunkAnchored(bytes32 id, bytes[] calldata data) external onlyOwner {
        address[] memory addrs = new address[](data.length);
        for (uint256 i = 0; i < data.length; i++) {
            addrs[i] = ChunkLib.deployPiecePlain(data[i]);
        }
        anchoredPieces[id] = addrs;
        emit Published(id, addrs[0], data.length);
    }

    /// @notice O-6(a) incremental variant: append ONE anchored piece at
    /// `index`. A chunk bigger than one transaction can hold is published
    /// piece-by-piece (each tx stays under the block gas limit); the array
    /// grows on demand. Overwriting an existing index reverts — pieces are
    /// immutable once deployed.
    function publishAnchoredPiece(bytes32 id, uint256 index, bytes calldata data)
        external
        onlyOwner
    {
        address[] storage addrs = anchoredPieces[id];
        while (addrs.length <= index) {
            addrs.push(address(0));
        }
        require(addrs[index] == address(0), "PrawnaGateway: piece exists");
        addrs[index] = ChunkLib.deployPiecePlain(data);
        emit Published(id, addrs[index], data.length);
    }

    /// @notice O-6(a): fetch a chunk published with `publishChunkAnchored`.
    function fetchAnchored(bytes32 id) external view returns (bytes memory out) {
        address[] memory addrs = anchoredPieces[id];
        require(addrs.length > 0, "PrawnaGateway: unknown anchored chunk");
        uint256 total = 0;
        for (uint256 i = 0; i < addrs.length; i++) {
            total += ChunkLib.pieceSize(addrs[i]);
        }
        out = new bytes(total);
        uint256 offset = 0;
        for (uint256 i = 0; i < addrs.length; i++) {
            uint256 size = ChunkLib.pieceSize(addrs[i]);
            assembly {
                extcodecopy(mload(add(add(addrs, 0x20), shl(5, i))), add(add(out, 0x20), offset), 1, size)
            }
            offset += size;
        }
    }

    /// O-6(a): chunk id -> ordered piece addresses (one SSTORE slot per
    /// chunk, not per piece).
    mapping(bytes32 => address[]) internal anchoredPieces;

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

    // O-7 state: appended after the pre-existing storage so the layout stays
    // upgrade-compatible with deployed proxies.
    /// @notice O-7: the content root of a payload stored in blobs (sha256 of
    /// the canonical manifest bytes, same convention as `anchor`).
    bytes32 public blobAnchor;
    /// @notice O-7: the EIP-4844 versioned hashes of the current blob
    /// payload, read from `blobhash(i)` in the publishing transactions.
    bytes32[] internal _blobHashes;
    /// @notice O-7: execution block numbers of the blob transactions (one
    /// per tx; beacon-API readers derive the slot from the block timestamp).
    uint256[] internal _blobBlocks;
    /// @notice O-7 self-reposting: block number in which blob `i` was most
    /// recently carried, parallel to `_blobHashes`. Starts at the publishing
    /// block and is refreshed by `repostBlobs`, so a beacon reader always has
    /// a fresh block/slot to fetch the (ephemeral) blob bytes from. Appended
    /// after `_blobBlocks` to keep the proxy storage layout upgrade-safe.
    uint256[] internal _blobLocations;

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
