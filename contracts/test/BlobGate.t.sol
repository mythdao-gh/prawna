// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {BlobGate} from "../src/BlobGate.sol";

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

    function setUp() public {
        gate = new BlobGate();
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
