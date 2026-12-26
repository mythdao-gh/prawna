# Vendored: `mythdao/blobs` registry (test-only)

Copied verbatim from `~/Code/blobvernance/utils-blobs/blobs/src/` (blobvernance
PR-1, `766bdd6`) so prawna can pin `BlobGate`'s `DataRegistryCommitment` anchor
route against the REAL contract rather than a stand-in.

- `DataRegistry.sol`, `BlobLib.sol`, `IDataCommitment.sol` — unmodified.
- Not vendored: `KzgBlobScheme.sol`, `MerkleCommitment.sol` (the integration
  test registers a tiny local scheme instead, so no KZG precompile work is
  needed to exercise the registry path).

Re-sync with `cp ~/Code/blobvernance/utils-blobs/blobs/src/{DataRegistry,BlobLib,IDataCommitment}.sol contracts/test/vendor/blobregistry/`.
Test-only: these are not part of the prawna contracts or its build artifacts.
