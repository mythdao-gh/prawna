// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {ChunkLib} from "./ChunkLib.sol";
import {BlobKzg} from "./BlobKzg.sol";
import {Initializable7201} from "governance/Initializable7201.sol";
import {IGovernanceAuthority} from "governance/IGovernanceAuthority.sol";

/// @title PrawnaGateway — on-chain module server (PLAN.md R-4).
/// @notice G-8: a governance **core** behind a `GovernedProxy` over the
/// MultiBeacon id `prawna.Gateway`. No owner, no upgrade path of its own: the
/// MultiBeacon's structure is the only upgrade authority, and the config gate
/// is an `IGovernanceAuthority` seam (a bootstrap owner only until the gate is
/// handed over). Serving is EIP-5219 `request` (web3:// browsers) plus a
/// cheaper `fetch` for the loader's EIP-1193 chain provider.
///
/// Chunk layout: a chunk (one loader module) may exceed the 24KB code limit,
/// so it is split into pieces. Piece i of chunk `id` lives at CREATE2 salt
/// keccak256(abi.encodePacked(id, uint256(i))). `fetch`/`request` walk
/// pieces until a missing one, concatenating payloads — no on-chain index.
contract PrawnaGateway is Initializable7201 {
    struct KeyValue {
        string key;
        string value;
    }

    /// @dev ERC-7201 namespace for the gateway's storage (a core behind a
    ///      GovernedProxy: its state lives in namespaced slots, not slot 0).
    struct Layout {
        /// @notice config gate: a governance authority (a GovernanceExecutor
        ///         via FutarchyStructure, a Committee, ...). 0 = bootstrapping.
        address authority;
        /// @notice bootstrap config owner: may configure only while authority == 0
        address bootstrapOwner;
        /// @notice informational upgrade counter (no client reads it; the
        ///         beacon is the upgrade authority — see D-6)
        uint256 version;
        /// @notice O-1 content anchor: keccak256(concat(entryId32, sha256_i...))
        ///         over the published chunk set (ids sorted ascending). 0 = none.
        bytes32 anchor;
        /// @notice O-6(a): chunk id -> ordered piece addresses (one slot per chunk)
        mapping(bytes32 => address[]) anchoredPieces;
        /// @notice salt -> deployed piece address (set by publish)
        mapping(bytes32 => address) pieces;
        /// @notice O-7: content root of a payload stored in blobs
        bytes32 blobAnchor;
        /// @notice O-7: EIP-4844 versioned hashes of the current blob payload
        bytes32[] blobHashes;
        /// @notice O-7: execution block numbers of the blob transactions
        uint256[] blobBlocks;
        /// @notice O-7 self-reposting: block number where blob i last lived
        uint256[] blobLocations;
    }

    /// @notice keccak256(abi.encode(uint256(keccak256("mythdao.prawna.gateway.v1")) - 1)) & ~0xff
    bytes32 private constant GATEWAY_SLOT =
        0xfde1939fc3b6271259dc984e9f35a8419c82aa89f94f74ce983a2e46d7bab200;

    function _l() private pure returns (Layout storage l) {
        assembly ("memory-safe") {
            l.slot := GATEWAY_SLOT
        }
    }

    event Published(bytes32 indexed salt, address indexed piece, uint256 size);
    event AnchorSet(bytes32 indexed root);
    event BlobAnchorSet(bytes32 indexed root, uint256 blobCount);
    event BlobAnchorBlock(uint256 blockNumber);
    event BlobsReposted(bytes32 indexed root, uint256 count, uint256 blockNumber);
    event AuthoritySet(address indexed authority);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    error NotOwner();
    error EmptyResource();
    error AlreadyInitialized();
    error NotAuthorized();

    /// @notice The config gate (a governance authority; 0 while bootstrapping).
    function authority() external view returns (address) {
        return _l().authority;
    }

    /// @notice The bootstrap owner (0 once the gate is handed to an authority).
    function owner() external view returns (address) {
        return _owner();
    }

    function _owner() internal view returns (address) {
        Layout storage l = _l();
        return l.authority == address(0) ? l.bootstrapOwner : address(0);
    }

    /// @notice The informational upgrade counter (no client reads it).
    function version() external view returns (uint256) {
        return _l().version;
    }

    /// @notice O-1: the content anchor (0 = none). Read by the loader/publisher.
    function anchor() external view returns (bytes32) {
        return _l().anchor;
    }

    /// @notice O-7: the content root of the blob payload (0 = none).
    /// Selector 0xf5d0996b is pinned in packages/loader and the repost package.
    function blobAnchor() external view returns (bytes32) {
        return _l().blobAnchor;
    }

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    /// @notice One-shot initializer, called atomically by the GovernedProxy
    ///         constructor (the proxy's storage gets the values).
    function initialize(address initialOwner) external onlyInit {
        Layout storage l = _l();
        l.bootstrapOwner = initialOwner == address(0) ? msg.sender : initialOwner;
        emit OwnershipTransferred(address(0), l.bootstrapOwner);
    }

    /// @notice Hand the config gate to a governance authority (bootstrap owner
    ///         only, once). After this the bootstrap owner is retired (owner()
    ///         reads 0) and every config call consults the authority.
    function setAuthority(address next) external {
        Layout storage l = _l();
        if (msg.sender != _owner() || next == address(0)) revert NotOwner();
        l.authority = next;
        emit AuthoritySet(next);
    }

    /// @notice The config gate: the authority while set, else the bootstrap
    ///         owner. Replaces the old `onlyOwner`.
    modifier onlyConfig() {
        Layout storage l = _l();
        address a = l.authority;
        if (a == address(0)) {
            if (msg.sender != l.bootstrapOwner) revert NotOwner();
        } else {
            (bool ok, bytes memory ret) = a.staticcall(
                abi.encodeCall(
                    IGovernanceAuthority.isAuthorized,
                    (address(this), msg.sender, msg.sig, msg.data)
                )
            );
            if (!ok || ret.length < 32 || abi.decode(ret, (bool)) == false) revert NotAuthorized();
        }
        _;
    }

    /// @notice Publish one piece. Salt is chosen by the publisher (the
    /// deterministic piece salt of a chunk id); publishing the same salt
    /// twice reverts (CREATE2 collision), which makes updates chunk-granular:
    /// only changed chunks get new ids and thus new salts.
    function publish(bytes32 salt, bytes calldata data) external onlyConfig returns (address piece) {
        piece = ChunkLib.deployPiece(salt, data);
        _l().pieces[salt] = piece;
        emit Published(salt, piece, data.length);
    }

    /// @notice O-6: publish ALL pieces of one chunk in a single transaction.
    /// Same per-piece CREATE2 + mapping writes as N `publish` calls, but the
    /// 21k base transaction cost and per-call overhead are paid once. A chunk
    /// that splits into 10 pieces saves ~190k gas (~$0.32 at the pinned fee).
    function publishChunk(bytes32 id, bytes[] calldata data) external onlyConfig {
        for (uint256 i = 0; i < data.length; i++) {
            bytes32 salt = keccak256(abi.encodePacked(id, i));
            address piece = ChunkLib.deployPiece(salt, data[i]);
            _l().pieces[salt] = piece;
            emit Published(salt, piece, data[i].length);
        }
    }

    /// @notice O-1: commit the content root of the off-chain payload. The
    /// root is keccak256(concat(entryId32, sha256_1..sha256_n)) with chunks
    /// sorted ascending by id — computed by the publisher, verified by the
    /// loader before any chunk is evaluated. Owner-gated like publish.
    function setAnchor(bytes32 root) external onlyConfig {
        _l().anchor = root;
        emit AnchorSet(root);
    }

    // -- O-7: EIP-4844 blob payloads ------------------------------------

    /// @notice O-7: commit a payload stored in EIP-4844 blobs. The blob
    /// versioned hashes are read from the CURRENT transaction with
    /// `blobhash(i)` (EIP-4844), so the commitment is bound to the actual
    /// blobs of this tx rather than to publisher-supplied values. Replaces
    /// any previous blob payload.
    function setBlobAnchor(bytes32 root) external onlyConfig {
        delete _l().blobHashes;
        delete _l().blobBlocks;
        delete _l().blobLocations;
        uint256 n = _collectBlobHashes();
        require(n > 0, "PrawnaGateway: no blobs in tx");
        _l().blobAnchor = root;
        _l().blobBlocks.push(block.number);
        emit BlobAnchorSet(root, n);
        emit BlobAnchorBlock(block.number);
    }

    /// @notice O-7: append the blobs of a follow-up blob transaction to the
    /// current blob payload. Needed when a payload needs more blobs than one
    /// transaction can carry (6 on Ethereum mainnet). The root must match the
    /// current `blobAnchor` so a partial payload cannot be slipped into an
    /// unrelated anchor.
    function extendBlobAnchor(bytes32 root) external onlyConfig {
        require(_l().blobAnchor != bytes32(0) && root == _l().blobAnchor, "PrawnaGateway: wrong blob anchor");
        uint256 n = _collectBlobHashes();
        require(n > 0, "PrawnaGateway: no blobs in tx");
        _l().blobBlocks.push(block.number);
        emit BlobAnchorSet(root, _l().blobHashes.length);
        emit BlobAnchorBlock(block.number);
    }

    /// @notice O-7: execution block numbers of the blob transactions (one
    /// entry per tx; parallel to the blob groups in `blobHashes`).Readers on
    /// a beacon API derive the slot from the block timestamp.
    function blobBlocks() external view returns (uint256[] memory) {
        return _l().blobBlocks;
    }

    /// @notice O-7: the blob versioned hashes of the current blob payload,
    /// in order. Each is the EIP-4844 `blobhash(i)` of the tx that carried
    /// the blob.
    function blobHashes() external view returns (bytes32[] memory) {
        return _l().blobHashes;
    }

    /// @notice O-7: number of blobs in the current blob payload.
    function blobCount() external view returns (uint256) {
        return _l().blobHashes.length;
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
        for (uint256 i = 0; i < _l().blobHashes.length; i++) {
            if (_l().blobHashes[i] == vh) return true;
        }
        return false;
    }

    /// @notice O-7 self-reposting: block number where blob `i` currently lives.
    function blobLocationOf(uint256 i) external view returns (uint256) {
        return _l().blobLocations[i];
    }

    /// @notice O-7 self-reposting: block numbers where each blob of the
    /// current payload was most recently carried, parallel to `blobHashes()`.
    function blobLocations() external view returns (uint256[] memory) {
        return _l().blobLocations;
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
        require(_l().blobAnchor != bytes32(0) && root == _l().blobAnchor, "PrawnaGateway: wrong blob anchor");
        uint256 n = indices.length;
        require(n > 0, "PrawnaGateway: no indices");
        for (uint256 k = 0; k < n; k++) {
            bytes32 h = blobhash(k);
            require(h != bytes32(0), "PrawnaGateway: missing blob");
            uint256 idx = indices[k];
            require(idx < _l().blobHashes.length, "PrawnaGateway: bad index");
            require(_l().blobHashes[idx] == h, "PrawnaGateway: blob hash mismatch");
            _l().blobLocations[idx] = block.number;
        }
        require(blobhash(n) == bytes32(0), "PrawnaGateway: extra blobs in tx");
        emit BlobAnchorBlock(block.number);
        emit BlobsReposted(root, n, block.number);
    }

    /// Collect blobhash(0..) of the current transaction into `_l().blobHashes`
    /// and record this block as each blob's location. `blobhash(i)` is 0 for
    /// out-of-range indices; a valid versioned hash always starts with
    /// version byte 0x01, so 0 ends the scan.
    function _collectBlobHashes() internal returns (uint256 n) {
        for (uint256 i = 0;; i++) {
            bytes32 h = blobhash(i);
            if (h == bytes32(0)) break;
            _l().blobHashes.push(h);
            _l().blobLocations.push(block.number);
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
    function publishChunkAnchored(bytes32 id, bytes[] calldata data) external onlyConfig {
        address[] memory addrs = new address[](data.length);
        for (uint256 i = 0; i < data.length; i++) {
            addrs[i] = ChunkLib.deployPiecePlain(data[i]);
        }
        _l().anchoredPieces[id] = addrs;
        emit Published(id, addrs[0], data.length);
    }

    /// @notice O-6(a) incremental variant: append ONE anchored piece at
    /// `index`. A chunk bigger than one transaction can hold is published
    /// piece-by-piece (each tx stays under the block gas limit); the array
    /// grows on demand. Overwriting an existing index reverts — pieces are
    /// immutable once deployed.
    function publishAnchoredPiece(bytes32 id, uint256 index, bytes calldata data)
        external
        onlyConfig
    {
        address[] storage addrs = _l().anchoredPieces[id];
        while (addrs.length <= index) {
            addrs.push(address(0));
        }
        require(addrs[index] == address(0), "PrawnaGateway: piece exists");
        addrs[index] = ChunkLib.deployPiecePlain(data);
        emit Published(id, addrs[index], data.length);
    }

    /// @notice O-6(a): fetch a chunk published with `publishChunkAnchored`.
    function fetchAnchored(bytes32 id) external view returns (bytes memory out) {
        address[] memory addrs = _l().anchoredPieces[id];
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
        return _l().pieces[salt];
    }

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
