// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {BlobGitVerifier, BlobGitJournal, ISteelValidator, ISteelReceiptValidator} from "../src/BlobGitVerifier.sol";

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

    /// When non-zero, only this configID is accepted (the shape `Steel.sol`
    /// has: it knows a fixed set of chain-spec digests and returns false for
    /// anything else). Zero accepts any configID (the plain stub mode).
    bytes32 public acceptedConfigID;

    function set(bool ok_, bool reverts_) external {
        ok = ok_;
        reverts = reverts_;
    }

    function accept(bytes32 configID) external {
        acceptedConfigID = configID;
    }

    function validateCommitment(uint256, bytes32, bytes32 configID)
        external
        view
        returns (bool)
    {
        if (reverts) revert("InvalidCommitmentBlockNumber");
        if (acceptedConfigID != bytes32(0) && configID != acceptedConfigID) return false;
        return ok;
    }
}

/// A faithful stand-in for the zkVM receipt verifier: `seal` must be the
/// keccak256 of the journal the guest committed (the real adapter uses
/// sha256 for risc0, keccak for Airbender — either way the point is that the
/// seal binds the WHOLE journal, tail included).
contract StubReceipts is ISteelReceiptValidator {
    bytes32 public immutable image;
    constructor(bytes32 image_) {
        image = image_;
    }
    function sealFor(bytes calldata journal) external pure returns (bytes32) {
        return keccak256(journal);
    }
    function verifyJournal(bytes32 imageId, bytes calldata journal, bytes calldata seal)
        external
        view
        returns (bool)
    {
        if (imageId != image) return false;
        if (seal.length != 32) return false;
        return bytes32(seal) == keccak256(journal);
    }
}

contract BlobGitVerifierTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    BlobGitVerifier verifier;
    StubSteel steel;
    StubReceipts receipts;
    bytes32 constant IMAGE_ID = keccak256("blobgit-guest-image");

    uint256 constant REPO_ID = 7;
    bytes32 constant ANCHOR = keccak256("anchor-root");
    bytes32 constant REF_MAIN = keccak256("refs/heads/main");
    bytes32 constant REF_DEV = keccak256("refs/heads/dev");
    bytes32 constant COMMIT_MAIN = keccak256("commit-main");
    bytes32 constant COMMIT_DEV = keccak256("commit-dev");
    bytes32 constant BLOB_1 = keccak256("blob-1");
    bytes32 constant BLOB_2 = keccak256("blob-2");

    // steel-restole 2bf9b76: Base is an OP-stack chain, so its ChainSpec is the
    // Ethereum SpecId ladder projected at the OP fork timestamps. The digest
    // therefore differs from upstream risc0-op-steel's BASE_MAINNET_CHAIN_SPEC
    // (which hashes OpSpecIds) — do NOT mix a proof from a real OP-steel Base
    // prover with these. Steel.sol knows these two; so must the validator you
    // inject into BlobGitVerifier.
    bytes32 constant BASE_MAINNET_CONFIG_ID =
        0xacdf350bc334c2f181935d5561c237f00848417fc173cd0cc51a3457b9ce0408;
    bytes32 constant BASE_SEPOLIA_CONFIG_ID =
        0x202282dfd194679c471f446981a01db38ef93a967c19cfc1596f92a45ac1de69;
    // Upstream `risc0-op-steel`'s digests for the same two chains. The projected
    // specs deliberately do NOT return these (upstream hashes OpSpecId
    // discriminants 100..=109; the projection hashes Ethereum SpecIds), so they
    // are explicit negatives: a real OP-steel Base proof must be refused.
    // Verified in steel-restole 52232df (both a from-source read and an
    // independent recomputation of the tagged-struct digest, pinned by
    // `upstream_op_digest_is_reproducible` and by `Steel.sol`'s
    // UPSTREAM_OP_BASE_*_CONFIG_ID constants, which `configID()` never returns).
    bytes32 constant UPSTREAM_OP_BASE_MAINNET_CONFIG_ID =
        0xd16332d74ced8e4fa1cc0810be6d01ea607018745cba80c230a4b79498c513ef;
    bytes32 constant UPSTREAM_OP_BASE_SEPOLIA_CONFIG_ID =
        0x3519660d6ecbd34367740f5ca18449cba8b389594f69f177bbf21c46e505c61e;
    // any other chain's digest — also refused
    bytes32 constant SOME_OTHER_CONFIG_ID = keccak256("some-other-chain-spec");

    function setUp() public {
        steel = new StubSteel();
        receipts = new StubReceipts(IMAGE_ID);
        verifier = new BlobGitVerifier(steel, receipts, IMAGE_ID);
    }

    /// A seal binding exactly this journal (what the guest committed).
    function _seal(bytes memory journal) internal pure returns (bytes memory) {
        return abi.encodePacked(keccak256(journal));
    }

    /// verifiedState over a journal with a matching (honest-guest) seal.
    function _verify(bytes memory journal) internal view returns (BlobGitJournal.RepoState memory) {
        return verifier.verifiedState(journal, _seal(journal));
    }

    /// requireRepoRef over a journal with a matching (honest-guest) seal.
    function _reqRef(bytes memory journal, uint256 repoId, bytes32 refName, bytes32 commit)
        internal
        view
        returns (bytes32)
    {
        return verifier.requireRepoRef(journal, _seal(journal), repoId, refName, commit);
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
        return _journalWithConfig(
            blockNumber, blockHash, keccak256("prague-config"), repoId, anchorRoot, names, commits, hashes
        );
    }

    function _journalWithConfig(
        uint256 blockNumber,
        bytes32 blockHash,
        bytes32 configID,
        uint256 repoId,
        bytes32 anchorRoot,
        bytes32[] memory names,
        bytes32[] memory commits,
        bytes32[] memory hashes
    ) internal pure returns (bytes memory) {
        bytes memory commitment = abi.encode(blockNumber, blockHash, configID);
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
        BlobGitJournal.RepoState memory s = _verify(_goodJournal());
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
        _verify(short);
    }

    function test_verifiedState_revertsWhenSteelRejects() public {
        steel.set(true, false);
        steel.set(false, false);
        vm.expectRevert();
        _verify(_goodJournal());
    }

    function test_verifiedState_revertsWhenSteelRevertsOutOfWindow() public {
        steel.set(true, true); // Steel reverts for an out-of-window block
        vm.expectRevert();
        _verify(_goodJournal());
    }

    function test_verifiedState_rejectsMismatchedRefArrayLengths() public {
        bytes memory j = _journal(
            1000, keccak256("h"), REPO_ID, ANCHOR,
            _two(REF_MAIN, REF_DEV), _one(COMMIT_MAIN), _two(BLOB_1, BLOB_2)
        );
        vm.expectRevert();
        _verify(j);
    }

    // ── dependency assertions ─────────────────────────────────────────────

    function test_requireRepoRef_acceptsProvenRef() public {
        bytes32 root = _reqRef(_goodJournal(), REPO_ID, REF_MAIN, COMMIT_MAIN);
        assert(root == ANCHOR);
        // the second ref too
        root = _reqRef(_goodJournal(), REPO_ID, REF_DEV, COMMIT_DEV);
        assert(root == ANCHOR);
    }

    function test_requireRepoRef_rejectsUnprovenRef() public {
        vm.expectRevert();
        _reqRef(_goodJournal(), REPO_ID, keccak256("refs/heads/nope"), COMMIT_MAIN);
    }

    function test_requireRepoRef_rejectsWrongCommit() public {
        vm.expectRevert();
        _reqRef(_goodJournal(), REPO_ID, REF_MAIN, keccak256("other-commit"));
    }

    function test_requireRepoRef_rejectsWrongRepoId() public {
        vm.expectRevert();
        _reqRef(_goodJournal(), REPO_ID + 1, REF_MAIN, COMMIT_MAIN);
    }

    function test_requireRepoRef_rejectsEmptyBlobSet() public {
        bytes memory j = _journal(
            1000, keccak256("h"), REPO_ID, ANCHOR, _one(REF_MAIN), _one(COMMIT_MAIN),
            new bytes32[](0)
        );
        vm.expectRevert();
        _reqRef(j, REPO_ID, REF_MAIN, COMMIT_MAIN);
    }

    /// The second half of the bridge: the sync'd pack hash must equal the
    /// proven anchor root.
    function test_requirePackMatches_acceptsMatchingHash() public {
        bytes32 root = _reqRef(_goodJournal(), REPO_ID, REF_MAIN, COMMIT_MAIN);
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

    // ── Base (8453): the configID is the validator's pin, not the verifier's ──

    /// The verifier pins no configID of its own — it forwards the journal's
    /// configID to the injected validator, so the chain-spec digest lives in
    /// exactly one place (Steel.sol / its adapter). A Base journal validates
    /// when the validator knows the Base mainnet digest.
    function test_verifiedState_acceptsBaseMainnetConfigID() public {
        steel.accept(BASE_MAINNET_CONFIG_ID);
        bytes memory j = _journalWithConfig(
            1000, keccak256("base-block"), BASE_MAINNET_CONFIG_ID, REPO_ID, ANCHOR,
            _two(REF_MAIN, REF_DEV), _two(COMMIT_MAIN, COMMIT_DEV), _two(BLOB_1, BLOB_2)
        );
        BlobGitJournal.RepoState memory s = _verify(j);
        assert(s.repoId == REPO_ID && s.anchorRoot == ANCHOR);
    }

    function test_verifiedState_acceptsBaseSepoliaConfigID() public {
        steel.accept(BASE_SEPOLIA_CONFIG_ID);
        bytes memory j = _journalWithConfig(
            7, keccak256("sepolia-block"), BASE_SEPOLIA_CONFIG_ID, REPO_ID, ANCHOR,
            _one(REF_MAIN), _one(COMMIT_MAIN), _one(BLOB_1)
        );
        assert(_verify(j).repoId == REPO_ID);
    }

    /// A proof from a *different* prover/spec is refused at the validator, not
    /// silently accepted: the pin is the validator's, so mixing provers fails
    /// closed. The upstream `risc0-op-steel` Base digest is the sharp case —
    /// same chain, different ladder (OpSpecId vs SpecId).
    function test_verifiedState_rejectsUpstreamOpSteelBaseMainnetConfigID() public {
        steel.accept(BASE_MAINNET_CONFIG_ID);
        bytes memory j = _journalWithConfig(
            1000, keccak256("base-block"), UPSTREAM_OP_BASE_MAINNET_CONFIG_ID, REPO_ID, ANCHOR,
            _one(REF_MAIN), _one(COMMIT_MAIN), _one(BLOB_1)
        );
        vm.expectRevert();
        _verify(j);
    }

    function test_verifiedState_rejectsUpstreamOpSteelBaseSepoliaConfigID() public {
        steel.accept(BASE_SEPOLIA_CONFIG_ID);
        bytes memory j = _journalWithConfig(
            7, keccak256("sepolia-block"), UPSTREAM_OP_BASE_SEPOLIA_CONFIG_ID, REPO_ID, ANCHOR,
            _one(REF_MAIN), _one(COMMIT_MAIN), _one(BLOB_1)
        );
        vm.expectRevert();
        _verify(j);
    }

    function test_verifiedState_rejectsForeignConfigID() public {
        steel.accept(BASE_MAINNET_CONFIG_ID);
        bytes memory j = _journalWithConfig(
            1000, keccak256("base-block"), SOME_OTHER_CONFIG_ID, REPO_ID, ANCHOR,
            _one(REF_MAIN), _one(COMMIT_MAIN), _one(BLOB_1)
        );
        vm.expectRevert();
        _verify(j);
    }

    /// The verifier must not accept a chain it was not configured for: a
    /// test-spec (prague) configID is refused when the validator pins Base.
    function test_verifiedState_rejectsForeignKeyConfigID() public {
        steel.accept(BASE_MAINNET_CONFIG_ID);
        vm.expectRevert();
        _verify(_goodJournal()); // prague-config
    }

    // ── tail strictness: a grown tail must fail, not silently decode ──────

    /// `abi.decode` ignores trailing data, so without the length check a
    /// journal whose tail gained a sixth field (e.g. blobLocations) would
    /// decode as if the field were absent — a silent change. Guard it.
    function test_verifiedState_rejectsTailWithTrailingData() public {
        bytes32[] memory a = _one(REF_MAIN);
        bytes32[] memory c = _one(COMMIT_MAIN);
        bytes32[] memory h = _one(BLOB_1);
        bytes memory commitment = abi.encode(uint256(1000), keccak256("block-1000-hash"), keccak256("prague-config"));
        // SIX fields: the canonical five plus an appended extra word
        bytes memory tail6 = abi.encode(REPO_ID, ANCHOR, a, c, h, uint256(12345));
        vm.expectRevert();
        _verify(bytes.concat(commitment, tail6));
    }

    /// An *inserted* field already reverts in abi.decode (arrays read from the
    /// wrong offsets), so both reorderings fail closed.
    function test_verifiedState_rejectsTailWithInsertedField() public {
        bytes32[] memory a = _one(REF_MAIN);
        bytes32[] memory c = _one(COMMIT_MAIN);
        bytes32[] memory h = _one(BLOB_1);
        bytes memory commitment = abi.encode(uint256(1000), keccak256("block-1000-hash"), keccak256("prague-config"));
        bytes memory tailIns = abi.encode(REPO_ID, ANCHOR, uint256(12345), a, c, h);
        vm.expectRevert();
        _verify(bytes.concat(commitment, tailIns));
    }

    // ── the receipt check: a fabricated tail must NOT be accepted ──────────

    /// CRITICAL: `Steel.validateCommitment` validates only the 96-byte
    /// commitment (the block), not the tail. Before the receipt check an
    /// attacker could take a real recent block's (id, digest, configID) — all
    /// public — and attach a fabricated tail claiming any repo/ref/anchor.
    /// This test reproduces that forgery against a validator that accepts any
    /// commitment, and asserts the receipt check refuses it.
    function test_verifiedState_rejectsForgedTailOnRealCommitment() public {
        // the attacker's journal: a commitment the Steel check would accept
        // (StubSteel returns ok) plus a tail they invented
        bytes32[] memory names = _one(keccak256("refs/heads/main"));
        bytes32[] memory commits = _one(keccak256("attacker-chosen-commit"));
        bytes32[] memory hashes = _one(keccak256("attacker-chosen-blob"));
        bytes memory commitment = abi.encode(
            uint256(1000), keccak256("a-real-recent-block-hash"), keccak256("prague-config")
        );
        bytes memory forgedTail =
            abi.encode(uint256(7), keccak256("attacker-anchor"), names, commits, hashes);
        bytes memory journal = bytes.concat(commitment, forgedTail);

        // The commitment alone would pass (this is the hole, demonstrated).
        (uint256 id, bytes32 digest, bytes32 configID) =
            abi.decode(commitment, (uint256, bytes32, bytes32));
        assert(steel.validateCommitment(id, digest, configID));

        // A seal for a DIFFERENT journal (what an honest guest produced for the
        // real state) must not authenticate this one.
        bytes memory wrongSeal = _seal(_goodJournal());
        vm.expectRevert();
        verifier.verifiedState(journal, wrongSeal);

        // Nor an empty seal, nor a fabricated one.
        vm.expectRevert();
        verifier.verifiedState(journal, "");
        vm.expectRevert();
        verifier.verifiedState(journal, abi.encodePacked(keccak256("made-up")));

        // And the ref question is refused too, not just the decode.
        vm.expectRevert();
        verifier.requireRepoRef(journal, wrongSeal, 7, keccak256("refs/heads/main"), keccak256("attacker-chosen-commit"));
    }

    /// A seal for the wrong guest image is refused.
    function test_verifiedState_rejectsWrongImageId() public {
        bytes memory j = _goodJournal();
        bytes memory seal = _seal(j);
        BlobGitVerifier other = new BlobGitVerifier(steel, receipts, keccak256("some-other-guest"));
        vm.expectRevert();
        other.verifiedState(j, seal);
    }

    /// A verifier constructed with no image id refuses everything (fail closed).
    function test_verifiedState_rejectsZeroImageId() public {
        bytes memory j = _goodJournal();
        BlobGitVerifier unconfigured = new BlobGitVerifier(steel, receipts, bytes32(0));
        vm.expectRevert();
        unconfigured.verifiedState(j, _seal(j));
    }
}
