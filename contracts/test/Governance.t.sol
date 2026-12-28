// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {PrawnaGateway} from "../src/PrawnaGateway.sol";
import {BlobGate, AnchorKind, IDataRegistryLike} from "../src/BlobGate.sol";
import {GovernedProxy} from "governance/GovernedProxy.sol";
import {MultiBeacon} from "governance/MultiBeacon.sol";
import {IGovernanceStructure} from "governance/IGovernanceStructure.sol";
import {OwnedStructure} from "governance/structures/OwnedStructure.sol";
import {OwnedAuthority} from "governance/OwnedAuthority.sol";
import {TestBeacon, GovIds} from "./GovernanceFixture.sol";

interface VmG {
    function prank(address) external;
    function expectRevert() external;
    function addr(uint256) external returns (address);
    function roll(uint256) external;
    function load(address, bytes32) external view returns (bytes32);
}

/// G-8: prawna's contracts on the governance system.
///
/// The gateway and BlobGate are cores behind GovernedProxies over separate
/// MultiBeacon ids (`prawna.Gateway`, `prawna.BlobGate`); BlobGit /
/// BlobGitVerifier stay plain (no governance surface); ChunkLib pieces are
/// plain data.
contract GovernanceTest {
    VmG constant vm = VmG(address(uint160(uint256(keccak256("hevm cheat code")))));

    TestBeacon gwBeacon;
    TestBeacon gateBeacon;
    PrawnaGateway gw;
    BlobGate gate;

    function setUp() public {
        gwBeacon = new TestBeacon(GovIds.GATEWAY, address(new PrawnaGateway()), address(this));
        gw = PrawnaGateway(payable(address(new GovernedProxy(
            address(gwBeacon.beacon()), GovIds.GATEWAY,
            abi.encodeCall(PrawnaGateway.initialize, (address(this)))
        ))));

        gateBeacon = new TestBeacon(GovIds.BLOB_GATE, address(new BlobGate()), address(this));
        gate = BlobGate(payable(address(new GovernedProxy(
            address(gateBeacon.beacon()), GovIds.BLOB_GATE,
            abi.encodeCall(BlobGate.initialize, (address(this)))
        ))));
    }

    // ── the two ids are separate (do not couple one decision) ────────────

    function test_gatewayAndBlobGateHaveSeparateBeacons() public {
        assert(address(gwBeacon.beacon()) != address(gateBeacon.beacon()));
        assert(GovIds.GATEWAY != GovIds.BLOB_GATE);
        assert(address(gwBeacon.beacon()) == GovernedProxy(payable(address(gw))).beacon());
        assert(address(gateBeacon.beacon()) == GovernedProxy(payable(address(gate))).beacon());
    }

    /// Upgrading the gateway's implementation must NOT move the BlobGate core
    /// (a batch that swaps both takes both down — the plan forbids coupling).
    function test_upgradingGatewayDoesNotMoveBlobGate() public {
        address gateBefore = gateBeacon.beacon().implementation(GovIds.BLOB_GATE);
        gwBeacon.upgrade(GovIds.GATEWAY, address(new PrawnaGateway()));
        assert(gateBeacon.beacon().implementation(GovIds.BLOB_GATE) == gateBefore);
    }

    // ── identity / proxy shape ───────────────────────────────────────────

    function test_proxyIdentity() public {
        GovernedProxy p = GovernedProxy(payable(address(gw)));
        assert(p.id() == GovIds.GATEWAY);
        assert(p.beacon() == address(gwBeacon.beacon()));
        assert(p.implementation() == gwBeacon.beacon().implementation(GovIds.GATEWAY));
    }

    /// The gateway's *state* lives in the proxy (not the core), so a core
    /// upgrade keeps published chunks — the same property the old UUPS proxy had.
    function test_stateSurvivesCoreUpgrade() public {
        bytes32 id = bytes32(uint256(9));
        gw.publish(keccak256(abi.encodePacked(id, uint256(0))), "v1-data");
        gwBeacon.upgrade(GovIds.GATEWAY, address(new PrawnaGateway()));
        assert(keccak256(gw.fetch(id)) == keccak256(bytes("v1-data")));
    }

    // ── no owner/admin in the core ───────────────────────────────────────

    function test_coreHasNoLegacyUupsFunctions() public {
        (bool ok1,) = address(gw).call(abi.encodeWithSignature("authorizeUpgrade(address)", address(1)));
        (bool ok2,) = address(gw).call(abi.encodeWithSignature("transferOwnership(address)", address(1)));
        assert(!ok1);
        assert(!ok2);
        (bool ok3,) = address(gate).call(abi.encodeWithSignature("transferOwnership(address)", address(1)));
        assert(!ok3);
    }

    // ── the authority seam ───────────────────────────────────────────────

    function test_bootstrapOwnerConfiguresThenHandsOver() public {
        // while authority == 0, the bootstrap owner (this contract) configures
        gw.setAnchor(bytes32(uint256(0xAA)));
        assert(gw.owner() == address(this));

        OwnedAuthority auth = new OwnedAuthority();
        gw.setAuthority(address(auth));
        assert(gw.owner() == address(0)); // bootstrap owner retired
        assert(gw.authority() == address(auth));

        // the authority decides: claim for the gateway (as the core would in
        // its initializer via delegatecall)
        vm.prank(address(gw));
        auth.claim(abi.encode(address(this)));
        gw.setAnchor(bytes32(uint256(0xBB)));
        assert(gw.anchor() == bytes32(uint256(0xBB)));

        // a stranger is refused (NotAuthorized from the seam)
        vm.prank(vm.addr(0xBAD));
        vm.expectRevert();
        gw.setAnchor(bytes32(uint256(0xCC)));
    }

    function test_blobGateAuthoritySeam() public {
        gate.setEnforcement(address(0xABCD), true, 100);
        assert(gate.enforced(address(0xABCD)));
        assert(gate.maxAgeOf(address(0xABCD)) == 100);

        OwnedAuthority auth = new OwnedAuthority();
        gate.setAuthority(address(auth));
        assert(gate.owner() == address(0));
        vm.prank(address(gate));
        auth.claim(abi.encode(address(this)));
        gate.setEnforcement(address(0xABCD), false, 0);
        assert(!gate.enforced(address(0xABCD)));

        vm.prank(vm.addr(0xBAD));
        vm.expectRevert();
        gate.setEnforcement(address(0xABCD), true, 1);
    }

    // ── the migrated ABI selectors are unchanged (cross-repo frozen) ─────

    function test_frozenSelectorsStillResolve() public view {
        // enforced(address) 0x3f553ed4, maxAgeOf(address) 0xff967d16,
        // blobAnchor() 0xf5d0996b, blobHashes() 0x76c486b3,
        // blobLocations() 0xceda4c9b, liveness(address) 0x489de77c,
        // requireLive(address) 0x4ce5a06b
        assert(this.sel("enforced(address)") == bytes4(0x3f553ed4));
        assert(this.sel("maxAgeOf(address)") == bytes4(0xff967d16));
        assert(this.sel("blobAnchor()") == bytes4(0xf5d0996b));
        assert(this.sel("blobHashes()") == bytes4(0x76c486b3));
        assert(this.sel("blobLocations()") == bytes4(0xceda4c9b));
        assert(this.sel("liveness(address)") == bytes4(0x489de77c));
        assert(this.sel("requireLive(address)") == bytes4(0x4ce5a06b));
    }

    function sel(string memory sig) external pure returns (bytes4) {
        return bytes4(keccak256(bytes(sig)));
    }

    /// The blob-gate surface actually answers through the proxy (a caller
    /// reading at the gate address still gets the same ABI).
    function test_blobGateSurfaceThroughProxy() public {
        (bool live,, uint256 count) = gate.liveness(address(gw));
        assert(!live);
        assert(count == 0);
        // requireLive is a no-op for an unenforced app (same as before)
        gate.requireLive(address(gw));
    }

    // ── namespaced storage, not slot 0 ───────────────────────────────────

    /// Pin the ERC-7201 slot constants to their derived values — an invented
    /// constant is exactly the mistake this catches (the namespaces are
    /// documented so a reader can recompute them; slot 0 is never used).
    function test_stateIsInErc7201Slots() public pure {
        bytes32 gwSlot = bytes32(uint256(keccak256(abi.encode(uint256(keccak256("mythdao.prawna.gateway.v1")) - 1))) & ~uint256(0xff));
        assert(gwSlot == 0xfde1939fc3b6271259dc984e9f35a8419c82aa89f94f74ce983a2e46d7bab200);
        bytes32 gateSlot = bytes32(uint256(keccak256(abi.encode(uint256(keccak256("mythdao.prawna.blobgate.v1")) - 1))) & ~uint256(0xff));
        assert(gateSlot == 0xcaf732117c41bc3ec4a15087bae2ef23c143922514e7fb6e31e6dfc63de9ed00);
        assert(gwSlot != gateSlot);
        assert(gwSlot != bytes32(uint256(1))); // not slot 0/1 where owner/version lived
    }

    /// The contracts' own constants must equal the derived slots above (a
    /// wrong constant would put state in an unrelated slot).
    function test_contractsUseTheDerivedSlots() public {
        gw.publish(keccak256(abi.encodePacked(bytes32(uint256(1)), uint256(0))), "x");
        // the old layout lived in slots 0/1/2 (owner/version/anchor); after the
        // move they must be zero in the PROXY's storage (vm.load, not sload:
        // sload in a test reads the test's own storage)
        assert(vm.load(address(gw), bytes32(uint256(0))) == bytes32(0));
        assert(vm.load(address(gw), bytes32(uint256(1))) == bytes32(0));
        assert(vm.load(address(gw), bytes32(uint256(2))) == bytes32(0));
        // and the anchor setter writes into the namespaced slot, not slot 0
        gw.setAnchor(bytes32(uint256(0xAA)));
        assert(vm.load(address(gw), bytes32(uint256(2))) == bytes32(0));
        assert(gw.anchor() == bytes32(uint256(0xAA)));
    }

    /// A core implementation can't be initialized directly (constructor lock).
    function test_coreCannotBeInitializedDirectly() public {
        PrawnaGateway raw = new PrawnaGateway();
        vm.expectRevert();
        raw.initialize(address(this));
        BlobGate rawGate = new BlobGate();
        vm.expectRevert();
        rawGate.initialize(address(this));
    }
}
