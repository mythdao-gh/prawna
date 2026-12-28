// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {BlobGate, AnchorKind, AnchorView, IDataRegistryLike} from "../src/BlobGate.sol";
import {GovernedProxy} from "governance/GovernedProxy.sol";
import {TestBeacon, GovIds} from "./GovernanceFixture.sol";
import {DataRegistry} from "./vendor/blobregistry/DataRegistry.sol";
import {IDataCommitment} from "./vendor/blobregistry/IDataCommitment.sol";
import {BlobLib} from "./vendor/blobregistry/BlobLib.sol";

interface Vm {
    function prank(address) external;
    function expectRevert() external;
    function addr(uint256) external returns (address);
    function roll(uint256) external;
}

interface VmBlobs {
    function blobhashes(bytes32[] calldata hashes) external;
}

/// A minimal blob-anchored scheme: the commitment is the versioned hash, so the
/// registry's publish-time `blobhash(i)` check does the binding. No KZG needed.
contract BlobAnchoredScheme is IDataCommitment {
    function schemeId() external pure returns (bytes32) {
        return BlobLib.schemeDomain("test", 1);
    }

    function isBlobAnchored() external pure returns (bool) {
        return true;
    }

    function verifyOpening(bytes32, uint256, bytes32, bytes calldata) external pure returns (bool) {
        return true;
    }
}

/// Pins BlobGate's DataRegistryCommitment anchor route against the REAL
/// `DataRegistry` ABI (the one bug worth remembering: `recordOf` returns a
/// struct, so a flat 8-tuple declaration shifts every field by one word).
contract DataRegistryIntegrationTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    VmBlobs constant vmb = VmBlobs(address(uint160(uint256(keccak256("hevm cheat code")))));

    BlobGate gate;
    DataRegistry registry;
    BlobAnchoredScheme scheme;
    bytes32 schemeId;

    address constant APP = address(0xA11CE);

    TestBeacon gateBeacon;

    function setUp() public {
        gateBeacon = new TestBeacon(
            GovIds.BLOB_GATE, address(new BlobGate()), address(this)
        );
        gate = BlobGate(
            payable(address(new GovernedProxy(
                address(gateBeacon.beacon()),
                GovIds.BLOB_GATE,
                abi.encodeCall(BlobGate.initialize, (address(this)))
            )))
        );
        registry = new DataRegistry(address(this));
        scheme = new BlobAnchoredScheme();
        schemeId = scheme.schemeId();
        registry.setScheme(scheme);
        gate.setDataRegistry(IDataRegistryLike(address(registry)));
        vm.roll(1000);
    }

    /// Publish a blob-anchored record: the commitment MUST equal blobhash(0),
    /// so the versioned hash is stubbed on the tx.
    function _publish(bytes32 vh) internal returns (bytes32 id) {
        bytes32[] memory hs = new bytes32[](1);
        hs[0] = vh;
        vmb.blobhashes(hs);
        id = registry.publish(schemeId, vh, 0, "");
        gate.setAnchorSource(APP, AnchorKind.DataRegistryCommitment, id);
    }

    function test_realRegistry_structReaderDecodesRecord() public {
        bytes32 vh = keccak256("a-versioned-hash");
        bytes32 id = _publish(vh);
        // the real struct return decodes into our Record (not a shifted tuple)
        IDataRegistryLike.Record memory r = IDataRegistryLike(address(registry)).recordOf(id);
        assert(r.exists);
        assert(r.commitment == vh);
        assert(r.blobVersionedHash == vh);
        assert(r.schemeId == schemeId);
        assert(r.availableUntil == uint64(block.number + BlobLib.BLOB_DA_HORIZON_BLOCKS));
    }

    function test_realRegistry_gateReadsRootAndLiveness() public {
        bytes32 vh = keccak256("a-versioned-hash");
        _publish(vh);
        AnchorView memory v = gate.resolveAnchor(APP);
        assert(v.ok);
        // blob-anchored: the root IS the versioned hash
        assert(v.root == vh);
        assert(v.live);
        (bool live,, uint256 count) = gate.liveness(APP);
        assert(live);
        assert(count == 0);
    }

    function test_realRegistry_notLivePastHorizon() public {
        bytes32 vh = keccak256("a-versioned-hash");
        _publish(vh);
        // one block past the registry's horizon
        vm.roll(block.number + BlobLib.BLOB_DA_HORIZON_BLOCKS + 1);
        AnchorView memory v = gate.resolveAnchor(APP);
        assert(!v.live);
        // the registry itself reports unavailable too (it fixed the forever-true bug)
        assert(!registry.isAvailable(BlobLib.commitmentId(schemeId, vh)));
    }

    function test_realRegistry_liveAtHorizon() public {
        bytes32 vh = keccak256("a-versioned-hash");
        _publish(vh);
        uint64 until = IDataRegistryLike(address(registry)).recordOf(BlobLib.commitmentId(schemeId, vh)).availableUntil;
        vm.roll(uint256(until));
        AnchorView memory v = gate.resolveAnchor(APP);
        assert(v.live);
    }

    function test_realRegistry_requireLiveRevertsPastHorizon() public {
        bytes32 vh = keccak256("a-versioned-hash");
        _publish(vh);
        gate.setEnforcement(APP, true, 0);
        vm.roll(block.number + BlobLib.BLOB_DA_HORIZON_BLOCKS + 1);
        vm.expectRevert();
        gate.requireLive(APP);
    }

    function test_realRegistry_missingRecordIsNotLive() public {
        gate.setAnchorSource(APP, AnchorKind.DataRegistryCommitment, keccak256("nope"));
        AnchorView memory v = gate.resolveAnchor(APP);
        assert(!v.ok);
        (bool live,,) = gate.liveness(APP);
        assert(!live);
    }

    /// The documented semantic split: past the horizon WITH an archiveURI the
    /// registry still says available (the data is retrievable) but the blob
    /// anchor is NOT live. A consumer reading both must know which it asked.
    function test_realRegistry_archivedPastHorizon_availableButNotLive() public {
        bytes32 vh = keccak256("a-versioned-hash");
        bytes32[] memory hs = new bytes32[](1);
        hs[0] = vh;
        vmb.blobhashes(hs);
        bytes32 id = registry.publish(schemeId, vh, 0, "ipfs://archived");
        gate.setAnchorSource(APP, AnchorKind.DataRegistryCommitment, id);

        vm.roll(block.number + BlobLib.BLOB_DA_HORIZON_BLOCKS + 1);
        assert(registry.isAvailable(id));
        AnchorView memory v = gate.resolveAnchor(APP);
        assert(v.ok);
        assert(!v.live);
    }
}

/// Regression guard for the flat-tuple bug: `recordOf` returns a STRUCT, so its
/// ABI return starts with an offset word. Declaring it as a flat 8-tuple against
/// the struct-returning contract cannot decode the real record — it either
/// reverts (mis-reading the dynamic `archiveURI`) or silently yields shifted
/// fields. Either way it is unusable, which is why IDataRegistryLike declares
/// the struct. This test documents that so nobody "simplifies" it back.
interface IFlatRegistry {
    function recordOf(bytes32 commitmentId)
        external
        view
        returns (bytes32, bytes32, bytes32, address, uint64, uint64, string memory, bool);
}

contract DataRegistryFlatTupleBugTest is DataRegistryIntegrationTest {
    /// The struct decode is the only correct one.
    function test_structDecodeIsCorrect() public {
        bytes32 vh = keccak256("a-versioned-hash");
        bytes32 id = _publish(vh);
        IDataRegistryLike.Record memory r = IDataRegistryLike(address(registry)).recordOf(id);
        assert(r.exists);
        assert(r.commitment == vh);
        assert(r.blobVersionedHash == vh);
        assert(r.availableUntil == uint64(block.number + BlobLib.BLOB_DA_HORIZON_BLOCKS));
    }

    /// A flat 8-tuple decode of the same return data CANNOT produce the record.
    /// Here `abi.decode` reverts outright (the offset word makes the flat layout
    /// inconsistent with the dynamic `archiveURI`); when it does not revert the
    /// fields are shifted. Either way the flat declaration is unusable — which is
    /// exactly the bug this file guards.
    function test_flatTupleDecodeOfRealRecordFailsOrDisagrees() public {
        bytes32 vh = keccak256("a-versioned-hash");
        bytes32 id = _publish(vh);
        IDataRegistryLike.Record memory good = IDataRegistryLike(address(registry)).recordOf(id);

        (bool ok, bytes memory ret) = address(registry).staticcall(
            abi.encodeWithSelector(IFlatRegistry.recordOf.selector, id)
        );
        bool usable = false;
        if (ok && ret.length >= 8 * 32) {
            // decoding the flat tuple out of a struct-shaped return reverts
            // inside abi.decode; a guessed-at low-level unpack is not a decode
            try this.decodeFlat(ret) returns (
                bytes32 schemeIdFlat,
                bytes32 commitmentFlat,
                bytes32 vhFlat,
                bytes4,
                uint64,
                uint64,
                string memory,
                bool existsFlat
            ) {
                usable = schemeIdFlat == good.schemeId && commitmentFlat == good.commitment
                    && vhFlat == good.blobVersionedHash && existsFlat == good.exists;
            } catch {
                usable = false;
            }
        }
        assert(!usable);
    }

    function decodeFlat(bytes calldata ret)
        external
        pure
        returns (bytes32, bytes32, bytes32, bytes4, uint64, uint64, string memory, bool)
    {
        return abi.decode(ret, (bytes32, bytes32, bytes32, bytes4, uint64, uint64, string, bool));
    }
}
