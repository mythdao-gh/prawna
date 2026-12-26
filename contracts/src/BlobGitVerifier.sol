// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title BlobGitJournal — decode a Steel journal proving a BlobGit repo's state.
/// @notice Contract half of the Steel proof bridge (PLAN-blob-git §3.4): a
/// Steel guest proves a BlobGit repo's refs + anchor + blob hashes at a recent
/// block, and a consumer checks that proof instead of trusting an RPC. This is
/// NOT for public accessibility — plain `eth_call` reads a repo natively; it
/// exists so another on-chain system can *depend on* a repo (e.g. blobvernance
/// autoresearch syncing files).
///
/// ## Journal layout (finalized by steel-restole `dee88c0`)
///
///   offset 0..96    Steel.Commitment abi_encode(): (uint256 id, bytes32 digest, bytes32 configID)
///   offset 96..     abi_encode_params(uint256 repoId, bytes32 anchorRoot,
///                                     bytes32[] refNames, bytes32[] commits,
///                                     bytes32[] blobHashes)
///
/// The tail is a FLAT `abi_encode_params`, not one tuple: wrapping everything in
/// a tuple adds a leading offset word, so `commitment.abi_encode()` would not be
/// the first 96 bytes and the validator would read garbage. `blobCount` is
/// `blobHashes.length`.
library BlobGitJournal {
    /// 96-byte commitment + the 5-word head of the flat tail.
    uint256 internal constant MIN_LENGTH = 96 + 5 * 32;

    struct RepoState {
        uint256 repoId;
        bytes32 anchorRoot;
        bytes32[] refNames;
        bytes32[] commits;
        bytes32[] blobHashes;
    }

    error JournalTooShort(uint256 length);
    error RefArrayLengths(uint256 names, uint256 commits);
    error TrailingData(uint256 expected, uint256 actual);

    /// @notice Split a journal into its 96-byte commitment and its flat tail.
    function split(bytes calldata journal)
        internal
        pure
        returns (bytes memory commitment, bytes memory tail)
    {
        if (journal.length < MIN_LENGTH) revert JournalTooShort(journal.length);
        commitment = journal[0:96];
        tail = journal[96:];
    }

    /// @notice Decode the tail into the repo state it proves.
    /// @dev `abi.decode` IGNORES trailing data, so a journal whose tail gained a
    /// sixth field would decode as if the field were absent (verified: an
    /// appended field yields the same five values, while an inserted one
    /// reverts). That makes a tail extension a silent change — reject any
    /// trailing bytes so growing the tail is a deliberate joint edit between
    /// the guest and this decoder.
    function decode(bytes memory tail) internal pure returns (RepoState memory s) {
        (s.repoId, s.anchorRoot, s.refNames, s.commits, s.blobHashes) =
            abi.decode(tail, (uint256, bytes32, bytes32[], bytes32[], bytes32[]));
        if (s.refNames.length != s.commits.length) {
            revert RefArrayLengths(s.refNames.length, s.commits.length);
        }
        uint256 expected = abi.encode(s.repoId, s.anchorRoot, s.refNames, s.commits, s.blobHashes).length;
        if (tail.length != expected) revert TrailingData(expected, tail.length);
    }

    /// @notice The commit a proof says `refName` is at (zero if not mentioned).
    function commitOf(RepoState memory s, bytes32 refName) internal pure returns (bytes32) {
        for (uint256 i = 0; i < s.refNames.length; i++) {
            if (s.refNames[i] == refName) return s.commits[i];
        }
        return bytes32(0);
    }
}

/// @notice Steel's commitment validation, injected by the deployer so prawna
/// carries no import on steel-restole. A consumer deploys a one-line adapter
/// around `Steel.validateCommitment` (which is an internal library function)
/// and passes its address. As in Steel: reverts for a block outside the
/// ~8191-block EIP-2935 window, a wrong configID, or an unsupported version.
interface ISteelValidator {
    function validateCommitment(uint256 id, bytes32 digest, bytes32 configID)
        external
        view
        returns (bool);
}

/// @notice Receipt verification: prove that `journal` is exactly what a zkVM
/// guest of `imageId` committed.
///
/// ## Why this is REQUIRED and `ISteelValidator` alone is NOT enough
///
/// `Steel.validateCommitment` validates only the 96-byte commitment `(id,
/// digest, configID)` — the *block* — against `BLOCKHASH`. It says nothing
/// about the bytes after it. Since both come from calldata, an attacker can
/// take any recent block's commitment (a public value) and attach a
/// **fabricated tail** claiming any repo/ref/anchor they like; the commitment
/// check still passes. Upstream Steel's consumer closes this by verifying the
/// receipt: `VERIFIER.verify(seal, IMAGE_ID, sha256(journalData))`, which binds
/// the *whole* journal — tail included — to the guest image. The guest already
/// validated the state it read against that block, so the pair is:
///
///   receipt  ⇒ these journal bytes are this guest's output
///   commitment ⇒ that output's block is a real recent block on this chain
///
/// Backends differ in what they commit (risc0: sha256(journal); Airbender
/// commits keccak256 of the journal as 8 words), so the digest computation is
/// the adapter's business — hence this takes the journal bytes, not a digest.
interface ISteelReceiptValidator {
    function verifyJournal(bytes32 imageId, bytes calldata journal, bytes calldata seal)
        external
        view
        returns (bool);
}

/// @title BlobGitVerifier — check a BlobGit Steel journal and answer dependency
/// questions about a repo. Stateless: every answer comes from the journal.
contract BlobGitVerifier {
    error InvalidCommitment(uint256 id, bytes32 digest);
    error InvalidJournalProof(bytes32 imageId);
    error WrongRepo(uint256 expected, uint256 proven);
    error RefNotProven(bytes32 refName, bytes32 expected, bytes32 proven);
    error NoBlobs();
    error PackHashMismatch(bytes32 anchorRoot, bytes32 packHash);

    /// @notice The Steel validation for the chain being read (see ISteelValidator).
    ISteelValidator public immutable steel;

    /// @notice The receipt verification that binds the journal's tail (see
    /// ISteelReceiptValidator). Both this and `steel` are required: the
    /// commitment alone does not authenticate the tail.
    ISteelReceiptValidator public immutable receipts;

    /// @notice The zkVM image ID the receipt must be for.
    bytes32 public immutable imageId;

    constructor(ISteelValidator steel_, ISteelReceiptValidator receipts_, bytes32 imageId_) {
        steel = steel_;
        receipts = receipts_;
        imageId = imageId_;
    }

    /// @notice Authenticate the journal, then decode the repo state it proves.
    ///
    /// Both checks are required, in this order:
    ///  1. **receipt** — `seal` proves a guest of `imageId` committed exactly
    ///     these `journal` bytes (this is what authenticates the tail; without
    ///     it a caller can attach a fabricated tail to a real commitment);
    ///  2. **commitment** — the journal's block is a real recent block on this
    ///     chain (`validateCommitment` reverts for a block outside the ~8191
    ///     EIP-2935 window, so an archival read is rejected by construction).
    function verifiedState(bytes calldata journal, bytes calldata seal)
        public
        view
        returns (BlobGitJournal.RepoState memory s)
    {
        if (imageId == bytes32(0) || !receipts.verifyJournal(imageId, journal, seal)) {
            revert InvalidJournalProof(imageId);
        }
        (bytes memory commitment, bytes memory tail) = BlobGitJournal.split(journal);
        (uint256 id, bytes32 digest, bytes32 configID) =
            abi.decode(commitment, (uint256, bytes32, bytes32));
        if (!steel.validateCommitment(id, digest, configID)) {
            revert InvalidCommitment(id, digest);
        }
        s = BlobGitJournal.decode(tail);
    }

    /// @notice The core dependency question: does this journal prove that
    /// `refName` of repo `repoId` is at `commit`, with a non-empty blob set?
    /// @return anchorRoot the proven anchor root, for the caller's pack-hash
    ///         check (`requirePackMatches`).
    function requireRepoRef(
        bytes calldata journal,
        bytes calldata seal,
        uint256 repoId,
        bytes32 refName,
        bytes32 commit
    ) external view returns (bytes32 anchorRoot) {
        BlobGitJournal.RepoState memory s = verifiedState(journal, seal);
        if (s.repoId != repoId) revert WrongRepo(repoId, s.repoId);
        if (s.blobHashes.length == 0) revert NoBlobs();
        anchorRoot = s.anchorRoot;
        bytes32 proven = BlobGitJournal.commitOf(s, refName);
        if (proven == bytes32(0) || proven != commit) {
            revert RefNotProven(refName, commit, proven);
        }
    }

    /// @notice The second half of the bridge: the pack bytes the consumer
    /// synced must hash to the proven anchor root (sha256 — the prawna anchor
    /// convention). The bytes themselves are fetched by versioned hash from
    /// `blobHashes` and can additionally be checked with `BlobKzg`.
    function requirePackMatches(bytes32 anchorRoot, bytes32 packHash) external pure {
        if (anchorRoot == bytes32(0)) revert NoBlobs();
        if (anchorRoot != packHash) revert PackHashMismatch(anchorRoot, packHash);
    }
}
