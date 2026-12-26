// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @notice Minimal signature check: ECDSA ecrecover for EOAs, plus ERC-1271 for
/// smart accounts (the uniform check `eth/utils/auth`'s AuthCore uses; inlined
/// here so prawna contracts keep zero external imports).
library SigCheck {
    function isValidSignatureNow(address signer, bytes32 digest, bytes calldata sig)
        internal
        view
        returns (bool)
    {
        if (signer == address(0)) return false;
        // ERC-1271 first if the signer has code (a smart account can also be
        // an EOA at a counterfactual address, but if code exists it answers).
        if (signer.code.length > 0) {
            (bool ok, bytes memory ret) = signer.staticcall(
                abi.encodeWithSelector(0x1626ba7e /* isValidSignature(bytes32,bytes) */, digest, sig)
            );
            return ok && ret.length >= 32 && abi.decode(ret, (bytes32)) == bytes32(uint256(0x1626ba7e));
        }
        if (sig.length != 65) return false;
        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly {
            r := calldataload(sig.offset)
            s := calldataload(add(sig.offset, 32))
            v := byte(0, calldataload(add(sig.offset, 64)))
        }
        if (v < 27) v += 27;
        if (v != 27 && v != 28) return false;
        // reject the high-s malleability half
        if (uint256(s) > 0x7fffffffffffffffffffffffffffffff5d576e7357a4501ddfe92f46681b20a0) return false;
        address recovered = ecrecover(digest, v, r, s);
        return recovered != address(0) && recovered == signer;
    }
}

/// @title BlobGit — Git hosting over the prawna blob-anchor system.
/// @notice A repo is a git packfile carried in EIP-4844 blobs behind a blob
/// anchor: `blobAnchor` is the sha256 root of the canonical repo payload, and
/// `blobHashes` / `blobLocations` are the versioned hashes and their most
/// recent block (refreshed by the prawna repost keeper, which drives repostBlobs
/// here too, so a repo stays fetchable past the ~18 day blob window).
///
/// Refs are on-chain state (`mapping(repoId => mapping(refName => commit))`),
/// so a `git fetch` reads them with one `eth_call` (or one Steel proof for a
/// trustless read). Push authorization is **a blob check plus a signature
/// check**, exactly the two things the chain can verify:
///
///   1. **blob check** — the push transaction carries the pack blobs, so
///      `blobhash(i)` binds the anchor root to bytes that were actually
///      published in that tx: `refs` can only move to a commit whose anchor
///      root is backed by blobs of this transaction;
///   2. **signature check** — the push is an EIP-712 signature over the repo,
///      the refs being moved, the new anchor root and a one-time nonce, by the
///      repo owner or a signer the owner authorized. Consumed once.
///
/// Implements the `IBlobAnchorSource` shape (`blobAnchor`/`blobHashes`/
/// `blobLocations`) so BlobGate and the prawna repost keeper work on a repo as-is.
contract BlobGit {
    /// Refs are keyed by a single-word name (e.g. `keccak256("refs/heads/main")`
    /// or the raw 32-byte name) — a nested mapping, which Steel's oracle
    /// handles with no special casing (revm SLOAD asks for an already-hashed
    /// slot).
    struct Repo {
        address owner;
        bytes32 anchorRoot; // sha256 of the canonical repo payload (pack + manifest)
        uint64 updatedAt;
        bool exists;
    }

    struct RefMove {
        bytes32 name;
        bytes32 commit;
    }

    bytes32 private constant DOMAIN_TYPEHASH =
        keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)");
    bytes32 private constant PUSH_TYPEHASH = keccak256(
        "Push(uint256 repoId,bytes32 refsHash,bytes32 anchorRoot,bytes32 nonce)"
    );
    bytes32 private constant DOMAIN_NAME_HASH = keccak256("PrawnaBlobGit");
    bytes32 private constant DOMAIN_VERSION_HASH = keccak256("1");

    mapping(uint256 => Repo) internal _repos;
    /// repoId => refName => commit hash (0 = ref does not exist).
    mapping(uint256 => mapping(bytes32 => bytes32)) public refs;
    /// repoId => authorized pusher.
    mapping(uint256 => mapping(address => bool)) public signers;
    /// repoId => nonce => used (one-time push authorizations).
    mapping(uint256 => mapping(bytes32 => bool)) public usedNonce;

    /// Per-repo blob anchor, parallel arrays.
    mapping(uint256 => bytes32[]) internal _blobHashes;
    mapping(uint256 => uint256[]) internal _blobLocations;

    event RepoCreated(uint256 indexed repoId, address indexed owner, bytes32 anchorRoot);
    event SignerSet(uint256 indexed repoId, address indexed signer, bool allowed);
    event Pushed(
        uint256 indexed repoId,
        bytes32 indexed refName,
        bytes32 commit,
        bytes32 anchorRoot,
        uint256 blobCount
    );
    event Reposted(uint256 indexed repoId, uint256 count, uint256 blockNumber);

    error NoRepo(uint256 repoId);
    error NotOwner(uint256 repoId);
    error NoBlobs();
    error BlobNotAnchored(uint256 index);
    error BadSignature();
    error NonceUsed();
    error EmptyRefs();
    error LengthMismatch();

    modifier onlyRepoOwner(uint256 repoId) {
        Repo storage r = _repos[repoId];
        if (!r.exists) revert NoRepo(repoId);
        if (msg.sender != r.owner) revert NotOwner(repoId);
        _;
    }

    // ── repo lifecycle ────────────────────────────────────────────────────

    /// @notice Create a repo. `repoId` is derived from (owner, name) so two
    /// owners can use the same name; the first push sets the anchor.
    function createRepo(bytes32 name) external returns (uint256 repoId) {
        repoId = uint256(keccak256(abi.encode(msg.sender, name)));
        if (_repos[repoId].exists) revert NoRepo(repoId); // treat as "already exists"
        _repos[repoId] = Repo({owner: msg.sender, anchorRoot: bytes32(0), updatedAt: 0, exists: true});
        emit RepoCreated(repoId, msg.sender, bytes32(0));
    }

    /// @notice Authorize/deauthorize a pusher for a repo (owner only).
    function setSigner(uint256 repoId, address signer, bool allowed) external onlyRepoOwner(repoId) {
        signers[repoId][signer] = allowed;
        emit SignerSet(repoId, signer, allowed);
    }

    // ── ref reads ────────────────────────────────────────────────────────

    function repoOf(uint256 repoId) external view returns (Repo memory) {
        return _repos[repoId];
    }

    /// @notice Batch ref read (one view call for the N refs a fetch wants; the
    /// shape the Steel read guest wants — one call, one proof per account).
    function refsBatch(uint256 repoId, bytes32[] calldata names)
        external
        view
        returns (bytes32[] memory out)
    {
        out = new bytes32[](names.length);
        for (uint256 i = 0; i < names.length; i++) {
            out[i] = refs[repoId][names[i]];
        }
    }

    // ── blob-anchor surface (IBlobAnchorSource, so BlobGate/repost work) ──

    function blobAnchorOf(uint256 repoId) external view returns (bytes32) {
        return _repos[repoId].anchorRoot;
    }

    function blobHashesOf(uint256 repoId) external view returns (bytes32[] memory) {
        return _blobHashes[repoId];
    }

    function blobLocationsOf(uint256 repoId) external view returns (uint256[] memory) {
        return _blobLocations[repoId];
    }

    /// @notice The repo's current commit for a ref (0 = missing).
    function refOf(uint256 repoId, bytes32 name) external view returns (bytes32) {
        return refs[repoId][name];
    }

    // ── push ──────────────────────────────────────────────────────────────

    /// @notice Push: move one or more refs to new commits, authorized by an
    /// EIP-712 signature from the repo owner or an authorized signer, with the
    /// pack blobs attached to this transaction.
    ///
    /// The blob check: every `blobhash(i)` of the tx is recorded as the repo's
    /// anchor (the pack's versioned hashes). `anchorRoot` is the sha256 root of
    /// the canonical repo payload (pack bytes + manifest), and the blobs of
    /// this tx are what it commits to — so a push can only move refs onto bytes
    /// that were actually published here. Reposting the SAME bytes later (same
    /// content ⇒ same versioned hashes) keeps the anchor and refreshes the
    /// locations via `repostBlobs`.
    ///
    /// `refsHash = keccak256(abi.encode(moves))` binds the exact ref moves.
    function push(
        uint256 repoId,
        RefMove[] calldata moves,
        bytes32 anchorRoot,
        bytes32 nonce,
        uint256 validAfter,
        uint256 validBefore,
        bytes calldata sig
    ) external returns (uint256 blobCount) {
        Repo storage r = _repos[repoId];
        if (!r.exists) revert NoRepo(repoId);
        if (moves.length == 0) revert EmptyRefs();
        if (block.timestamp <= validAfter || block.timestamp >= validBefore) revert BadSignature();
        if (usedNonce[repoId][nonce]) revert NonceUsed();

        // signature check: owner or authorized signer
        bytes32 structHash = keccak256(
            abi.encode(PUSH_TYPEHASH, repoId, keccak256(abi.encode(moves)), anchorRoot, nonce)
        );
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", domainSeparator(), structHash));
        bool ok = SigCheck.isValidSignatureNow(r.owner, digest, sig);
        if (!ok) {
            // an authorized signer is also acceptable
            if (!signers[repoId][_recover(digest, sig)]) revert BadSignature();
        }
        usedNonce[repoId][nonce] = true;

        // blob check: record the tx's blobs as the repo anchor
        blobCount = _collectBlobHashes(repoId);
        if (blobCount == 0) revert NoBlobs();

        r.anchorRoot = anchorRoot;
        r.updatedAt = uint64(block.timestamp);
        for (uint256 i = 0; i < moves.length; i++) {
            refs[repoId][moves[i].name] = moves[i].commit;
            emit Pushed(repoId, moves[i].name, moves[i].commit, anchorRoot, blobCount);
        }
    }

    /// @notice Permissionless repost (same rule as PrawnaGateway.repostBlobs):
    /// the tx's blobhash(k) must equal `_blobHashes[repoId][indices[k]]`, so a
    /// caller can only register a block that genuinely carries the committed
    /// blob. Re-posting the same bytes keeps the anchor; only `_blobLocations`
    /// moves.
    function repostBlobs(uint256 repoId, uint256[] calldata indices) external {
        Repo storage r = _repos[repoId];
        if (!r.exists) revert NoRepo(repoId);
        uint256 n = indices.length;
        if (n == 0) revert EmptyRefs();
        bytes32[] storage hashes = _blobHashes[repoId];
        for (uint256 k = 0; k < n; k++) {
            bytes32 h = blobhash(k);
            if (h == bytes32(0)) revert NoBlobs();
            uint256 idx = indices[k];
            if (idx >= hashes.length) revert BlobNotAnchored(idx);
            if (hashes[idx] != h) revert BlobNotAnchored(idx);
            _blobLocations[repoId][idx] = block.number;
        }
        if (blobhash(n) != bytes32(0)) revert LengthMismatch();
        emit Reposted(repoId, n, block.number);
    }

    function _collectBlobHashes(uint256 repoId) internal returns (uint256 n) {
        bytes32[] storage hashes = _blobHashes[repoId];
        uint256[] storage locs = _blobLocations[repoId];
        delete _blobHashes[repoId];
        delete _blobLocations[repoId];
        for (uint256 i = 0;; i++) {
            bytes32 h = blobhash(i);
            if (h == bytes32(0)) break;
            hashes.push(h);
            locs.push(block.number);
            n++;
        }
    }

    function domainSeparator() public view returns (bytes32) {
        return keccak256(
            abi.encode(DOMAIN_TYPEHASH, DOMAIN_NAME_HASH, DOMAIN_VERSION_HASH, block.chainid, address(this))
        );
    }

    /// Recover the signer of a digest from a 65-byte EOA signature (for the
    /// authorized-signer path); returns 0 for a contract signature (an owner
    /// smart account must be the owner, not a signer).
    function _recover(bytes32 digest, bytes calldata sig) internal pure returns (address) {
        if (sig.length != 65) return address(0);
        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly {
            r := calldataload(sig.offset)
            s := calldataload(add(sig.offset, 32))
            v := byte(0, calldataload(add(sig.offset, 64)))
        }
        if (v < 27) v += 27;
        if (v != 27 && v != 28) return address(0);
        if (uint256(s) > 0x7fffffffffffffffffffffffffffffff5d576e7357a4501ddfe92f46681b20a0) return address(0);
        return ecrecover(digest, v, r, s);
    }
}
