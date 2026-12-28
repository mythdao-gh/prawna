// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {GovernedProxy} from "governance/GovernedProxy.sol";
import {TestBeacon, GovIds} from "./GovernanceFixture.sol";
import {BlobGate, AnchorKind, AnchorView, IDataRegistryLike} from "../src/BlobGate.sol";

interface Vm {
    function prank(address) external;
    function expectRevert() external;
    function expectRevert(bytes calldata) external;
    function expectRevert(bytes4) external;
    function addr(uint256) external returns (address);
    function roll(uint256) external;
}

interface VmBlobs {
    function blobhashes(bytes32[] calldata hashes) external;
}

/// A minimal anchor source: the shape BlobGate reads (root + locations).
contract FakeAnchor {
    bytes32 public blobAnchor;
    bytes32[] internal _hashes;
    uint256[] internal _locations;

    function set(bytes32 root, bytes32[] calldata hashes, uint256[] calldata locations) external {
        blobAnchor = root;
        _hashes = hashes;
        _locations = locations;
    }

    function blobHashes() external view returns (bytes32[] memory) {
        return _hashes;
    }

    function blobLocations() external view returns (uint256[] memory) {
        return _locations;
    }
}

contract BlobGateTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    BlobGate gate;
    FakeAnchor anchor;

    TestBeacon gateBeacon;

    function setUp() public {
        // G-8: BlobGate is a core behind a GovernedProxy over its OWN
        // MultiBeacon id prawna.BlobGate (separate beacon from the gateway's).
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
        anchor = new FakeAnchor();
        vm.roll(1000);
    }

    function _set(uint256[] memory locations) internal {
        bytes32[] memory hashes = new bytes32[](locations.length);
        for (uint256 i = 0; i < locations.length; i++) hashes[i] = bytes32(uint256(i + 1));
        anchor.set(keccak256("manifest"), hashes, locations);
    }

    function _two(uint256 a, uint256 b) internal pure returns (uint256[] memory out) {
        out = new uint256[](2);
        out[0] = a;
        out[1] = b;
    }

    function test_liveness_liveWhenFresh() public {
        _set(_two(900, 950));
        (bool live, uint256 oldestAge, uint256 count) = gate.liveness(address(anchor));
        assert(live);
        assert(oldestAge == 100); // 1000 - 900
        assert(count == 2);
    }

    function test_liveness_notLiveWhenNoAnchor() public {
        (bool live,, uint256 count) = gate.liveness(address(anchor));
        assert(!live);
        assert(count == 0);
    }

    function test_liveness_notLiveAtHorizon() public {
        // oldest location is one block past the bound
        uint256 maxAge = gate.DEFAULT_MAX_AGE();
        vm.roll(maxAge + 1000);
        _set(_two(999, 1000));
        (bool live, uint256 oldestAge,) = gate.liveness(address(anchor));
        assert(!live);
        assert(oldestAge == maxAge + 1);
    }

    function test_liveness_liveExactlyAtBound() public {
        uint256 maxAge = gate.DEFAULT_MAX_AGE();
        vm.roll(maxAge + 1000);
        _set(_two(1000, 1000));
        (bool live, uint256 oldestAge,) = gate.liveness(address(anchor));
        assert(live);
        assert(oldestAge == maxAge);
    }

    function test_setEnforcement_onlyOwner() public {
        vm.prank(vm.addr(0xBAD));
        vm.expectRevert();
        gate.setEnforcement(address(anchor), true, 0);
    }

    function test_setEnforcement_customMaxAge() public {
        _set(_two(1000 - 300, 999));
        // default bound would call this live; a 100-block bound must not
        (bool liveBefore,,) = gate.liveness(address(anchor));
        assert(liveBefore);
        gate.setEnforcement(address(anchor), true, 100);
        (bool liveAfter,,) = gate.liveness(address(anchor));
        assert(!liveAfter);
        assert(gate.maxAgeOf(address(anchor)) == 100);
    }

    function test_requireLive_noopWhenNotEnforced() public {
        _set(_two(1, 2)); // ancient
        gate.requireLive(address(anchor)); // not enforced -> no-op, no revert
    }

    function test_requireLive_revertsOnStale() public {
        vm.roll(gate.DEFAULT_MAX_AGE() + 2000);
        _set(_two(1, 2));
        gate.setEnforcement(address(anchor), true, 0);
        vm.expectRevert();
        gate.requireLive(address(anchor));
    }

    function test_requireLive_revertsWithNoAnchor() public {
        gate.setEnforcement(address(anchor), true, 0);
        vm.expectRevert();
        gate.requireLive(address(anchor));
    }

    function test_requireLive_passesWhenFresh() public {
        _set(_two(990, 995));
        gate.setEnforcement(address(anchor), true, 0);
        gate.requireLive(address(anchor));
    }

    function test_requireLivePayload_checksRoot() public {
        _set(_two(990, 995));
        // anchor root is keccak("manifest"); the payload must hash to it under
        // sha256, so this mismatch must revert
        vm.expectRevert();
        gate.requireLivePayload(address(anchor), bytes("not the manifest"));
    }

    function test_requireLivePayload_acceptsMatchingSha256() public {
        bytes memory payload = bytes("the frontend manifest bytes");
        bytes32 root = sha256(payload);
        bytes32[] memory hashes = new bytes32[](1);
        hashes[0] = bytes32(uint256(1));
        uint256[] memory locations = new uint256[](1);
        locations[0] = 995;
        anchor.set(root, hashes, locations);
        bytes32 got = gate.requireLivePayload(address(anchor), payload);
        assert(got == root);
    }

    function test_requireLivePayload_revertsWhenStaleAndEnforced() public {
        vm.roll(gate.DEFAULT_MAX_AGE() + 2000);
        bytes memory payload = bytes("the frontend manifest bytes");
        bytes32[] memory hashes = new bytes32[](1);
        hashes[0] = bytes32(uint256(1));
        uint256[] memory locations = new uint256[](1);
        locations[0] = 1;
        anchor.set(sha256(payload), hashes, locations);
        gate.setEnforcement(address(anchor), true, 0);
        vm.expectRevert();
        gate.requireLivePayload(address(anchor), payload);
    }
}

/// A minimal stand-in for the mythdao/blobs DataRegistry: just the read surface
/// BlobGate uses (isAvailable + recordOf). `recordOf` MUST return a struct, not
/// a flat tuple — a struct's ABI return starts with an offset word, and a flat
/// declaration silently shifts every field by one word. (Pinned against the REAL
/// contract in DataRegistryIntegration.t.sol.)
contract FakeRegistry {
    struct Rec {
        bytes32 schemeId;
        bytes32 commitment;
        bytes32 blobVersionedHash;
        address publisher;
        uint64 publishedAt;
        uint64 availableUntil;
        string archiveURI;
        bool exists;
    }

    mapping(bytes32 => Rec) internal _recs;
    mapping(bytes32 => bool) internal _avail;

    function publish(bytes32 id, bytes32 commitment, bytes32 vh, uint64 until, bool available) external {
        _recs[id] = Rec({
            schemeId: bytes32(uint256(1)),
            commitment: commitment,
            blobVersionedHash: vh,
            publisher: msg.sender,
            publishedAt: uint64(block.number),
            availableUntil: until,
            archiveURI: "",
            exists: true
        });
        _avail[id] = available;
    }

    function isAvailable(bytes32 id) external view returns (bool) {
        return _avail[id];
    }

    function recordOf(bytes32 id) external view returns (Rec memory) {
        return _recs[id];
    }
}

contract BlobGateRegistryTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    BlobGate gate;
    FakeRegistry registry;
    bytes32 constant COMMITMENT = keccak256("blob-versioned-hash");
    bytes32 constant COMMITMENT_ID = keccak256("commitment-id");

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
        registry = new FakeRegistry();
        gate.setDataRegistry(IDataRegistryLike(address(registry)));
        vm.roll(1000);
    }

    function _pointAtRegistry(address app, uint64 until, bool available) internal {
        registry.publish(COMMITMENT_ID, COMMITMENT, COMMITMENT, until, available);
        gate.setAnchorSource(app, AnchorKind.DataRegistryCommitment, COMMITMENT_ID);
    }

    function test_registry_anchorIsLiveWhileAvailable() public {
        _pointAtRegistry(address(0xA11CE), 5000, true);
        (bool live, uint256 age, uint256 count) = gate.liveness(address(0xA11CE));
        assert(live);
        assert(age == 0);
        assert(count == 0);
    }

    function test_registry_anchorIsNotLiveWhenRegistrySaysUnavailable() public {
        _pointAtRegistry(address(0xA11CE), 5000, false);
        (bool live,,) = gate.liveness(address(0xA11CE));
        assert(!live);
    }

    function test_registry_anchorIsNotLivePastHorizonEvenIfRegistrySaysAvailable() public {
        // past availableUntil (block 1000 vs until 500) -> not live
        _pointAtRegistry(address(0xA11CE), 500, true);
        (bool live,,) = gate.liveness(address(0xA11CE));
        assert(!live);
    }

    function test_registry_anchorMissingRecordIsNotLive() public {
        gate.setAnchorSource(address(0xA11CE), AnchorKind.DataRegistryCommitment, keccak256("unknown"));
        (bool live,, uint256 count) = gate.liveness(address(0xA11CE));
        assert(!live);
        assert(count == 0);
    }

    function test_registry_requireLive_revertsWhenUnavailable() public {
        _pointAtRegistry(address(0xA11CE), 5000, false);
        gate.setEnforcement(address(0xA11CE), true, 0);
        vm.expectRevert();
        gate.requireLive(address(0xA11CE));
    }

    function test_registry_requireLive_passesWhenLive() public {
        _pointAtRegistry(address(0xA11CE), 5000, true);
        gate.setEnforcement(address(0xA11CE), true, 0);
        gate.requireLive(address(0xA11CE));
    }

    function test_registry_setAnchorSource_onlyOwner() public {
        vm.prank(vm.addr(0xBAD));
        vm.expectRevert();
        gate.setAnchorSource(address(0xA11CE), AnchorKind.DataRegistryCommitment, COMMITMENT_ID);
    }

    function test_registry_anchorKindDefaultsToDirect() public {
        assert(gate.anchorKind(address(0xA11CE)) == AnchorKind.Direct);
    }

    function test_registry_resolveAnchor_reportsRoot() public {
        _pointAtRegistry(address(0xA11CE), 5000, true);
        AnchorView memory v = gate.resolveAnchor(address(0xA11CE));
        assert(v.ok);
        assert(v.root == COMMITMENT);
        assert(v.live);
    }
}
