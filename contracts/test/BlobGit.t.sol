// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {BlobGit} from "../src/BlobGit.sol";

interface Vm {
    function prank(address) external;
    function expectRevert() external;
    function expectRevert(bytes calldata) external;
    function expectRevert(bytes4) external;
    function addr(uint256) external returns (address);
    function roll(uint256) external;
    function warp(uint256) external;
    function sign(uint256, bytes32) external returns (uint8, bytes32, bytes32);
}

interface VmBlobs {
    function blobhashes(bytes32[] calldata hashes) external;
}

contract BlobGitTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    VmBlobs constant vmb = VmBlobs(address(uint160(uint256(keccak256("hevm cheat code")))));

    BlobGit gitContract;
    uint256 constant OWNER_PK = 0xA11CE;
    uint256 constant OTHER_PK = 0xB0B;
    address owner;
    address other;

    bytes32 constant REF_MAIN = keccak256("refs/heads/main");
    bytes32 constant REF_DEV = keccak256("refs/heads/dev");
    bytes32 constant ANCHOR = keccak256("a-repo-anchor");
    bytes32 constant COMMIT_1 = keccak256("commit-1");

    function setUp() public {
        gitContract = new BlobGit();
        owner = vm.addr(OWNER_PK);
        other = vm.addr(OTHER_PK);
        vm.warp(1_000_000);
    }

    function _createRepo() internal returns (uint256 repoId) {
        vm.prank(owner);
        repoId = gitContract.createRepo("repo");
    }

    function _moves(bytes32 name, bytes32 commit) internal pure returns (BlobGit.RefMove[] memory m) {
        m = new BlobGit.RefMove[](1);
        m[0] = BlobGit.RefMove({name: name, commit: commit});
    }

    function _pushDigest(uint256 repoId, BlobGit.RefMove[] memory moves, bytes32 anchorRoot, bytes32 nonce)
        internal
        view
        returns (bytes32)
    {
        bytes32 pushTypehash = keccak256("Push(uint256 repoId,bytes32 refsHash,bytes32 anchorRoot,bytes32 nonce)");
        bytes32 structHash =
            keccak256(abi.encode(pushTypehash, repoId, keccak256(abi.encode(moves)), anchorRoot, nonce));
        return keccak256(abi.encodePacked("\x19\x01", gitContract.domainSeparator(), structHash));
    }

    function _sign(uint256 pk, bytes32 digest) internal returns (bytes memory) {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, digest);
        return abi.encodePacked(r, s, v);
    }

    /// Attach one blob hash to the tx (the pack the push introduces).
    function _withBlob(bytes32 vh) internal {
        bytes32[] memory hs = new bytes32[](1);
        hs[0] = vh;
        vmb.blobhashes(hs);
    }

    // ── repo lifecycle ────────────────────────────────────────────────────

    function test_createRepo_derivesIdFromOwnerAndName() public {
        uint256 repoId = _createRepo();
        assert(repoId == uint256(keccak256(abi.encode(owner, bytes32("repo")))));
        BlobGit.Repo memory r = gitContract.repoOf(repoId);
        assert(r.exists);
        assert(r.owner == owner);
        assert(r.anchorRoot == bytes32(0));
    }

    function test_createRepo_twoOwnersSameNameDiffer() public {
        uint256 a = _createRepo();
        vm.prank(other);
        uint256 b = gitContract.createRepo("repo");
        assert(a != b);
    }

    function test_setSigner_onlyOwner() public {
        uint256 repoId = _createRepo();
        vm.prank(other);
        vm.expectRevert();
        gitContract.setSigner(repoId, other, true);
    }

    // ── push: signature + blob check ──────────────────────────────────────

    function test_push_setsRefsAndAnchor() public {
        uint256 repoId = _createRepo();
        BlobGit.RefMove[] memory moves = _moves(REF_MAIN, COMMIT_1);
        bytes32 nonce = keccak256("n1");
        bytes memory sig = _sign(OWNER_PK, _pushDigest(repoId, moves, ANCHOR, nonce));
        bytes32 vh = keccak256("a-versioned-hash");
        _withBlob(vh);

        uint256 blobCount = gitContract.push(repoId, moves, ANCHOR, nonce, 0, type(uint256).max, sig);
        assert(blobCount == 1);
        assert(gitContract.refOf(repoId, REF_MAIN) == COMMIT_1);
        assert(gitContract.blobAnchorOf(repoId) == ANCHOR);
        bytes32[] memory hs = gitContract.blobHashesOf(repoId);
        assert(hs.length == 1 && hs[0] == vh);
        uint256[] memory locs = gitContract.blobLocationsOf(repoId);
        assert(locs.length == 1 && locs[0] == block.number);
    }

    function test_push_requiresBlobs() public {
        uint256 repoId = _createRepo();
        BlobGit.RefMove[] memory moves = _moves(REF_MAIN, COMMIT_1);
        bytes32 nonce = keccak256("n1");
        bytes memory sig = _sign(OWNER_PK, _pushDigest(repoId, moves, ANCHOR, nonce));
        // no blobs attached
        vm.expectRevert(BlobGit.NoBlobs.selector);
        gitContract.push(repoId, moves, ANCHOR, nonce, 0, type(uint256).max, sig);
    }

    function test_push_rejectsBadSignature() public {
        uint256 repoId = _createRepo();
        BlobGit.RefMove[] memory moves = _moves(REF_MAIN, COMMIT_1);
        bytes32 nonce = keccak256("n1");
        // signed by a stranger, who is not an authorized signer
        bytes memory sig = _sign(OTHER_PK, _pushDigest(repoId, moves, ANCHOR, nonce));
        _withBlob(keccak256("vh"));
        vm.expectRevert(BlobGit.BadSignature.selector);
        gitContract.push(repoId, moves, ANCHOR, nonce, 0, type(uint256).max, sig);
    }

    function test_push_acceptsAuthorizedSigner() public {
        uint256 repoId = _createRepo();
        vm.prank(owner);
        gitContract.setSigner(repoId, other, true);
        BlobGit.RefMove[] memory moves = _moves(REF_MAIN, COMMIT_1);
        bytes32 nonce = keccak256("n1");
        bytes memory sig = _sign(OTHER_PK, _pushDigest(repoId, moves, ANCHOR, nonce));
        _withBlob(keccak256("vh"));
        gitContract.push(repoId, moves, ANCHOR, nonce, 0, type(uint256).max, sig);
        assert(gitContract.refOf(repoId, REF_MAIN) == COMMIT_1);
    }

    function test_push_rejectsReplayedNonce() public {
        uint256 repoId = _createRepo();
        BlobGit.RefMove[] memory moves = _moves(REF_MAIN, COMMIT_1);
        bytes32 nonce = keccak256("n1");
        bytes memory sig = _sign(OWNER_PK, _pushDigest(repoId, moves, ANCHOR, nonce));
        _withBlob(keccak256("vh"));
        gitContract.push(repoId, moves, ANCHOR, nonce, 0, type(uint256).max, sig);
        // a second push with the SAME nonce must fail (consume-once)
        _withBlob(keccak256("vh2"));
        vm.expectRevert(BlobGit.NonceUsed.selector);
        gitContract.push(repoId, moves, ANCHOR, nonce, 0, type(uint256).max, sig);
    }

    function test_push_rejectsOutOfWindow() public {
        uint256 repoId = _createRepo();
        BlobGit.RefMove[] memory moves = _moves(REF_MAIN, COMMIT_1);
        bytes32 nonce = keccak256("n1");
        bytes memory sig = _sign(OWNER_PK, _pushDigest(repoId, moves, ANCHOR, nonce));
        _withBlob(keccak256("vh"));
        // validBefore in the past
        vm.expectRevert(BlobGit.BadSignature.selector);
        gitContract.push(repoId, moves, ANCHOR, nonce, 0, 1, sig);
    }

    function test_push_rejectsEmptyRefs() public {
        uint256 repoId = _createRepo();
        BlobGit.RefMove[] memory moves = new BlobGit.RefMove[](0);
        bytes32 nonce = keccak256("n1");
        bytes memory sig = _sign(OWNER_PK, _pushDigest(repoId, moves, ANCHOR, nonce));
        _withBlob(keccak256("vh"));
        vm.expectRevert(BlobGit.EmptyRefs.selector);
        gitContract.push(repoId, moves, ANCHOR, nonce, 0, type(uint256).max, sig);
    }

    function test_push_rejectsUnknownRepo() public {
        BlobGit.RefMove[] memory moves = _moves(REF_MAIN, COMMIT_1);
        bytes32 nonce = keccak256("n1");
        bytes memory sig = _sign(OWNER_PK, _pushDigest(999, moves, ANCHOR, nonce));
        _withBlob(keccak256("vh"));
        vm.expectRevert();
        gitContract.push(999, moves, ANCHOR, nonce, 0, type(uint256).max, sig);
    }

    function test_push_multiRefBindsAllMoves() public {
        uint256 repoId = _createRepo();
        BlobGit.RefMove[] memory moves = new BlobGit.RefMove[](2);
        moves[0] = BlobGit.RefMove({name: REF_MAIN, commit: COMMIT_1});
        moves[1] = BlobGit.RefMove({name: REF_DEV, commit: keccak256("commit-dev")});
        bytes32 nonce = keccak256("n1");
        bytes memory sig = _sign(OWNER_PK, _pushDigest(repoId, moves, ANCHOR, nonce));
        _withBlob(keccak256("vh"));
        gitContract.push(repoId, moves, ANCHOR, nonce, 0, type(uint256).max, sig);
        assert(gitContract.refOf(repoId, REF_MAIN) == COMMIT_1);
        assert(gitContract.refOf(repoId, REF_DEV) == keccak256("commit-dev"));
    }

    function test_push_signatureIsBoundToTheRefMoves() public {
        uint256 repoId = _createRepo();
        BlobGit.RefMove[] memory signed = _moves(REF_MAIN, COMMIT_1);
        bytes32 nonce = keccak256("n1");
        bytes memory sig = _sign(OWNER_PK, _pushDigest(repoId, signed, ANCHOR, nonce));
        // the pusher tries to move a DIFFERENT ref with a signature over `signed`
        BlobGit.RefMove[] memory swapped = _moves(REF_DEV, COMMIT_1);
        _withBlob(keccak256("vh"));
        vm.expectRevert(BlobGit.BadSignature.selector);
        gitContract.push(repoId, swapped, ANCHOR, nonce, 0, type(uint256).max, sig);
    }

    function test_push_signatureIsBoundToTheAnchor() public {
        uint256 repoId = _createRepo();
        BlobGit.RefMove[] memory moves = _moves(REF_MAIN, COMMIT_1);
        bytes32 nonce = keccak256("n1");
        bytes memory sig = _sign(OWNER_PK, _pushDigest(repoId, moves, ANCHOR, nonce));
        _withBlob(keccak256("vh"));
        vm.expectRevert(BlobGit.BadSignature.selector);
        gitContract.push(repoId, moves, keccak256("another-anchor"), nonce, 0, type(uint256).max, sig);
    }

    // ── batch reads (the shape the Steel read guest wants) ────────────────

    function test_refsBatch_returnsAllRefsInOneCall() public {
        uint256 repoId = _createRepo();
        BlobGit.RefMove[] memory moves = new BlobGit.RefMove[](2);
        moves[0] = BlobGit.RefMove({name: REF_MAIN, commit: COMMIT_1});
        moves[1] = BlobGit.RefMove({name: REF_DEV, commit: keccak256("commit-dev")});
        bytes32 nonce = keccak256("n1");
        bytes memory sig = _sign(OWNER_PK, _pushDigest(repoId, moves, ANCHOR, nonce));
        _withBlob(keccak256("vh"));
        gitContract.push(repoId, moves, ANCHOR, nonce, 0, type(uint256).max, sig);

        bytes32[] memory names = new bytes32[](3);
        names[0] = REF_MAIN;
        names[1] = REF_DEV;
        names[2] = keccak256("refs/heads/missing");
        bytes32[] memory out = gitContract.refsBatch(repoId, names);
        assert(out.length == 3);
        assert(out[0] == COMMIT_1);
        assert(out[1] == keccak256("commit-dev"));
        assert(out[2] == bytes32(0));
    }

    // ── repost (permissionless, commitment-stable) ────────────────────────

    function test_repost_refreshesLocations() public {
        uint256 repoId = _createRepo();
        BlobGit.RefMove[] memory moves = _moves(REF_MAIN, COMMIT_1);
        bytes32 nonce = keccak256("n1");
        bytes memory sig = _sign(OWNER_PK, _pushDigest(repoId, moves, ANCHOR, nonce));
        bytes32 vh = keccak256("a-versioned-hash");
        _withBlob(vh);
        gitContract.push(repoId, moves, ANCHOR, nonce, 0, type(uint256).max, sig);
        // via_ir re-reads block.number across cheatcode calls, so pin literals
        vm.roll(5000);
        vm.prank(other); // permissionless
        _withBlob(vh);
        uint256[] memory indices = new uint256[](1);
        gitContract.repostBlobs(repoId, indices);
        assert(gitContract.blobLocationsOf(repoId)[0] == 5000);
        assert(gitContract.blobAnchorOf(repoId) == ANCHOR); // anchor unchanged
    }

    function test_repost_rejectsUnanchoredBlob() public {
        uint256 repoId = _createRepo();
        BlobGit.RefMove[] memory moves = _moves(REF_MAIN, COMMIT_1);
        bytes32 nonce = keccak256("n1");
        bytes memory sig = _sign(OWNER_PK, _pushDigest(repoId, moves, ANCHOR, nonce));
        _withBlob(keccak256("a-versioned-hash"));
        gitContract.push(repoId, moves, ANCHOR, nonce, 0, type(uint256).max, sig);

        _withBlob(keccak256("not-the-blob"));
        uint256[] memory indices = new uint256[](1);
        vm.expectRevert();
        gitContract.repostBlobs(repoId, indices);
    }
}
