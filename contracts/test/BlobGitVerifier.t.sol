// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {BlobGitVerifier, BlobGitJournal, ISteelValidator} from "../src/BlobGitVerifier.sol";

interface Vm {
    function prank(address) external;
    function expectRevert() external;
    function addr(uint256) external returns (address);
}

/// Stand-in for the Steel commitment check: accepts when `ok`, else reverts the
/// way Steel does for an out-of-window block.
contract StubSteel is ISteelValidator {
    bool public ok = true;
    bool public reverts;

    function set(bool ok_, bool reverts_) external {
        ok = ok_;
        reverts = reverts_;
    }

    function validateCommitment(uint256, bytes32, bytes32) external view returns (bool) {
        if (reverts) revert("InvalidCommitmentBlockNumber");
        return ok;
    }
}

contract BlobGitVerifierTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    BlobGitVerifier verifier;
    StubSteel steel;

    uint256 constant REPO_ID = 7;
    bytes32 constant ANCHOR = keccak256("anchor-root");
    bytes32 constant REF_MAIN = keccak256("refs/heads/main");
    bytes32 constant REF_DEV = keccak256("refs/heads/dev");
    bytes32 constant COMMIT_MAIN = keccak256("commit-main");
    bytes32 constant COMMIT_DEV = keccak256("commit-dev");
    bytes32 constant BLOB_1 = keccak256("blob-1");
    bytes32 constant BLOB_2 = keccak256("blob-2");

    function setUp() public {
        steel = new StubSteel();
        verifier = new BlobGitVerifier(steel);
    }

    /// Build a journal exactly as steel-restole's BlobGitRead guest emits it:
    /// 96-byte Steel.Commitment abi_encode(), then a FLAT abi_encode_params of
    /// the 5 repo fields (not one tuple).
    function _journal(
        uint256 blockNumber,
        bytes32 blockHash,
        uint256 repoId,
        bytes32 anchorRoot,
        bytes32[] memory names,
        bytes32[] memory commits,
        bytes32[] memory hashes
    ) internal pure returns (bytes memory) {
        bytes memory commitment = abi.encode(blockNumber, blockHash, keccak256("prague-config"));
        bytes memory tail = abi.encode(repoId, anchorRoot, names, commits, hashes);
        return bytes.concat(commitment, tail);
    }

    function _two(bytes32 a, bytes32 b) internal pure returns (bytes32[] memory out) {
        out = new bytes32[](2);
        out[0] = a;
        out[1] = b;
    }

    function _one(bytes32 a) internal pure returns (bytes32[] memory out) {
        out = new bytes32[](1);
        out[0] = a;
    }

    function _goodJournal() internal pure returns (bytes memory) {
        return _journal(
            1000,
            keccak256("block-1000-hash"),
            REPO_ID,
            ANCHOR,
            _two(REF_MAIN, REF_DEV),
            _two(COMMIT_MAIN, COMMIT_DEV),
            _two(BLOB_1, BLOB_2)
        );
    }

    // ── journal decoding (the layout t-8d6a finalized) ────────────────────

    function test_verifiedState_decodesTheFiveTailFields() public {
        BlobGitJournal.RepoState memory s = verifier.verifiedState(_goodJournal());
        assert(s.repoId == REPO_ID);
        assert(s.anchorRoot == ANCHOR);
        assert(s.refNames.length == 2 && s.refNames[0] == REF_MAIN && s.refNames[1] == REF_DEV);
        assert(s.commits.length == 2 && s.commits[0] == COMMIT_MAIN && s.commits[1] == COMMIT_DEV);
        assert(s.blobHashes.length == 2 && s.blobHashes[0] == BLOB_1 && s.blobHashes[1] == BLOB_2);
    }

    /// The commitment must be EXACTLY the first 96 bytes — not a tuple-wrapped
    /// encoding with a leading offset word (the trap t-8d6a flagged).
    function test_journal_startsWithTheBareCommitment() public {
        // the first 96 bytes must decode as (id, digest, configID) with no
        // leading offset word
        bytes memory j = _goodJournal();
        bytes memory first96 = new bytes(96);
        for (uint256 i = 0; i < 96; i++) first96[i] = j[i];
        (uint256 id, bytes32 digest, bytes32 configID) =
            abi.decode(first96, (uint256, bytes32, bytes32));
        assert(id == 1000);
        assert(digest == keccak256("block-1000-hash"));
        assert(configID == keccak256("prague-config"));
    }

    function test_verifiedState_rejectsShortJournal() public {
        bytes memory short = new bytes(96 + 32);
        vm.expectRevert();
        verifier.verifiedState(short);
    }

    function test_verifiedState_revertsWhenSteelRejects() public {
        steel.set(true, false);
        steel.set(false, false);
        vm.expectRevert();
        verifier.verifiedState(_goodJournal());
    }

    function test_verifiedState_revertsWhenSteelRevertsOutOfWindow() public {
        steel.set(true, true); // Steel reverts for an out-of-window block
        vm.expectRevert();
        verifier.verifiedState(_goodJournal());
    }

    function test_verifiedState_rejectsMismatchedRefArrayLengths() public {
        bytes memory j = _journal(
            1000, keccak256("h"), REPO_ID, ANCHOR,
            _two(REF_MAIN, REF_DEV), _one(COMMIT_MAIN), _two(BLOB_1, BLOB_2)
        );
        vm.expectRevert();
        verifier.verifiedState(j);
    }

    // ── dependency assertions ─────────────────────────────────────────────

    function test_requireRepoRef_acceptsProvenRef() public {
        bytes32 root = verifier.requireRepoRef(_goodJournal(), REPO_ID, REF_MAIN, COMMIT_MAIN);
        assert(root == ANCHOR);
        // the second ref too
        root = verifier.requireRepoRef(_goodJournal(), REPO_ID, REF_DEV, COMMIT_DEV);
        assert(root == ANCHOR);
    }

    function test_requireRepoRef_rejectsUnprovenRef() public {
        vm.expectRevert();
        verifier.requireRepoRef(_goodJournal(), REPO_ID, keccak256("refs/heads/nope"), COMMIT_MAIN);
    }

    function test_requireRepoRef_rejectsWrongCommit() public {
        vm.expectRevert();
        verifier.requireRepoRef(_goodJournal(), REPO_ID, REF_MAIN, keccak256("other-commit"));
    }

    function test_requireRepoRef_rejectsWrongRepoId() public {
        vm.expectRevert();
        verifier.requireRepoRef(_goodJournal(), REPO_ID + 1, REF_MAIN, COMMIT_MAIN);
    }

    function test_requireRepoRef_rejectsEmptyBlobSet() public {
        bytes memory j = _journal(
            1000, keccak256("h"), REPO_ID, ANCHOR, _one(REF_MAIN), _one(COMMIT_MAIN),
            new bytes32[](0)
        );
        vm.expectRevert();
        verifier.requireRepoRef(j, REPO_ID, REF_MAIN, COMMIT_MAIN);
    }

    /// The second half of the bridge: the sync'd pack hash must equal the
    /// proven anchor root.
    function test_requirePackMatches_acceptsMatchingHash() public {
        bytes32 root = verifier.requireRepoRef(_goodJournal(), REPO_ID, REF_MAIN, COMMIT_MAIN);
        verifier.requirePackMatches(root, ANCHOR);
    }

    function test_requirePackMatches_rejectsWrongPack() public {
        vm.expectRevert();
        verifier.requirePackMatches(ANCHOR, keccak256("not-the-pack"));
    }

    function test_requirePackMatches_rejectsZeroAnchor() public {
        vm.expectRevert();
        verifier.requirePackMatches(bytes32(0), bytes32(0));
    }
}
