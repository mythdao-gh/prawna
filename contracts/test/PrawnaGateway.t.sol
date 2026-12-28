// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {PrawnaGateway} from "../src/PrawnaGateway.sol";
import {GovernedProxy} from "governance/GovernedProxy.sol";
import {TestBeacon, GovIds} from "./GovernanceFixture.sol";
import {OwnedAuthority} from "governance/OwnedAuthority.sol";
import {MultiBeacon} from "governance/MultiBeacon.sol";

/// Minimal cheatcode interface (no forge-std dependency — compartment rule)
interface Vm {
    function prank(address) external;
    function expectRevert() external;
    function expectRevert(bytes calldata) external;
    function addr(uint256) external returns (address);
    function roll(uint256) external;
}

contract PrawnaGatewayTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    PrawnaGateway gateway;

    TestBeacon beaconSet;

    function setUp() public {
        // G-8: the gateway is a core behind a GovernedProxy over
        // MultiBeacon id prawna.Gateway (a test contract owns the structure).
        beaconSet = new TestBeacon(
            GovIds.GATEWAY, address(new PrawnaGateway()), address(this)
        );
        gateway = PrawnaGateway(
            payable(address(new GovernedProxy(
                address(beaconSet.beacon()),
                GovIds.GATEWAY,
                abi.encodeCall(PrawnaGateway.initialize, (address(this)))
            )))
        );
    }

    function test_publishAndFetch() public {
        bytes memory data = "hello, on-chain world";
        bytes32 id = bytes32(uint256(1));
        bytes32 salt = keccak256(abi.encodePacked(id, uint256(0)));
        gateway.publish(salt, data);
        bytes memory got = gateway.fetch(id);
        assertEq(got, data);
    }

    function test_multipieceChunk() public {
        bytes32 id = bytes32(uint256(2));
        bytes memory piece0 = new bytes(1000);
        bytes memory piece1 = new bytes(500);
        for (uint256 i = 0; i < 1000; i++) piece0[i] = bytes1(uint8(i % 251));
        for (uint256 i = 0; i < 500; i++) piece1[i] = bytes1(uint8(i % 241));
        gateway.publish(keccak256(abi.encodePacked(id, uint256(0))), piece0);
        gateway.publish(keccak256(abi.encodePacked(id, uint256(1))), piece1);
        bytes memory got = gateway.fetch(id);
        assertEq(got, bytes.concat(piece0, piece1));
    }

    function test_eip5219Request() public {
        bytes memory data = "console.log('served')";
        bytes32 id = bytes32(uint256(3));
        bytes32 salt = keccak256(abi.encodePacked(id, uint256(0)));
        gateway.publish(salt, data);

        string[] memory resource = new string[](1);
        resource[0] = "0000000000000000000000000000000000000000000000000000000000000003";
        PrawnaGateway.KeyValue[] memory headers = new PrawnaGateway.KeyValue[](0);
        (uint16 status, string memory body, PrawnaGateway.KeyValue[] memory respHeaders) =
            gateway.request(resource, headers);
        assert(status == 200);
        assertEq(bytes(body), data);
        assert(respHeaders.length == 2);
    }

    function test_bootstrapChunkIdZero() public {
        bytes memory boot = "/* loader bootstrap */";
        gateway.publish(keccak256(abi.encodePacked(bytes32(0), uint256(0))), boot);
        string[] memory resource = new string[](1);
        resource[0] = "";
        PrawnaGateway.KeyValue[] memory headers = new PrawnaGateway.KeyValue[](0);
        (uint16 status, string memory body, ) = gateway.request(resource, headers);
        assert(status == 200);
        assertEq(bytes(body), boot);
    }

    function test_onlyOwnerCanPublish() public {
        vm.prank(vm.addr(1));
        vm.expectRevert();
        gateway.publish(bytes32(uint256(123)), "x");
    }

    function test_authorityHandoverRetiresBootstrapOwner() public {
        // G-8: transferOwnership is gone. Config is gated by an
        // IGovernanceAuthority (or the bootstrap owner until setAuthority).
        OwnedAuthority auth = new OwnedAuthority();
        gateway.setAuthority(address(auth));
        assert(address(gateway.authority()) == address(auth));
        assert(gateway.owner() == address(0)); // bootstrap owner retired

        // OwnedAuthority keys by msg.sender (= the core = the proxy address),
        // so the claim must come from the gateway itself. In practice the core
        // claims in its initializer (delegatecalled by the proxy); here we
        // prank as the gateway to model that.
        vm.prank(address(gateway));
        auth.claim(abi.encode(address(this)));
        gateway.publish(keccak256(abi.encodePacked(bytes32(uint256(9)), uint256(0))), "y");
        assertEq(gateway.fetch(bytes32(uint256(9))), bytes("y"));

        // a stranger is refused
        vm.prank(vm.addr(0xBAD));
        vm.expectRevert();
        gateway.publish(bytes32(uint256(10)), "z");
    }

    function test_upgradeViaBeacon() public {
        gateway.publish(keccak256(abi.encodePacked(bytes32(uint256(7)), uint256(0))), "v1-data");
        // the MultiBeacon structure moves the id to a new implementation
        address oldImpl = address(beaconSet.beacon().implementation(GovIds.GATEWAY));
        PrawnaGateway logicV2 = new PrawnaGateway();
        beaconSet.upgrade(GovIds.GATEWAY, address(logicV2));
        assert(address(beaconSet.beacon().implementation(GovIds.GATEWAY)) == address(logicV2));
        assert(oldImpl != address(logicV2));
        // chunk data survives the upgrade (state lives in the proxy)
        assertEq(gateway.fetch(bytes32(uint256(7))), bytes("v1-data"));
    }

    function test_strangerCannotUpgradeThroughBeacon() public {
        PrawnaGateway logicV2 = new PrawnaGateway();
        // NB: hoist the beacon into a local first — `beaconSet.beacon()` is
        // itself an external call and would consume the vm.prank below.
        MultiBeacon b = beaconSet.beacon();
        vm.prank(vm.addr(2));
        vm.expectRevert();
        b.setImplementation(GovIds.GATEWAY, address(logicV2), "");
    }

    /// A legacy UUPS-style upgradeTo must not exist on the new core: the
    /// beacon is the only upgrade authority.
    function test_coreHasNoLegacyUpgrade() public {
        // calling authorizeUpgrade on the proxy delegatecalls the core, which
        // has no such function -> reverts (no fallback in the core)
        (bool ok,) = address(gateway).call(
            abi.encodeWithSignature("authorizeUpgrade(address)", address(0x1))
        );
        assert(!ok);
    }

    // -- gas measurement ----------------------------------------------------

    function test_gasPerPiece() public {
        bytes memory piece = new bytes(23552); // max safe piece under 24KB
        for (uint256 i = 0; i < piece.length; i += 64) {
            piece[i] = bytes1(uint8(i));
        }
        uint256 g0 = gasleft();
        gateway.publish(keccak256(abi.encodePacked(bytes32(uint256(100)), uint256(0))), piece);
        uint256 deployGas = g0 - gasleft();

        bytes32 id = bytes32(uint256(100));
        uint256 g1 = gasleft();
        gateway.fetch(id);
        uint256 fetchGas = g1 - gasleft();

        emit log_named_uint("deploy gas for 23552-byte piece", deployGas);
        emit log_named_uint("fetch gas (view)", fetchGas);
        emit log_named_uint("deploy gas per byte", deployGas / piece.length);
    }

    function test_gasPublishOnly() public {
        bytes memory piece = new bytes(23552);
        for (uint256 i = 0; i < piece.length; i += 64) piece[i] = bytes1(uint8(i));
        gateway.publish(keccak256(abi.encodePacked(bytes32(uint256(101)), uint256(0))), piece);
        // fresh salt, no extcodecopy of large data: measures publish alone
        uint256 g0 = gasleft();
        gateway.publish(keccak256(abi.encodePacked(bytes32(uint256(102)), uint256(0))), piece);
        emit log_named_uint("publish gas for 23552-byte piece", g0 - gasleft());
    }

    // minimal helpers (no forge-std)
    function assertEq(bytes memory a, bytes memory b) internal pure {
        require(a.length == b.length, "length mismatch");
        require(keccak256(a) == keccak256(b), "bytes mismatch");
    }

    event log_named_uint(string key, uint256 value);
}

/// O-1/O-6 additions: anchor commit, batched plain-create publishing.
contract PrawnaGatewayO6Test {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    event GasLog(string label, uint256 gas);

    PrawnaGateway gateway;

    TestBeacon beaconSet;

    function setUp() public {
        // G-8: the gateway is a core behind a GovernedProxy over
        // MultiBeacon id prawna.Gateway (a test contract owns the structure).
        beaconSet = new TestBeacon(
            GovIds.GATEWAY, address(new PrawnaGateway()), address(this)
        );
        gateway = PrawnaGateway(
            payable(address(new GovernedProxy(
                address(beaconSet.beacon()),
                GovIds.GATEWAY,
                abi.encodeCall(PrawnaGateway.initialize, (address(this)))
            )))
        );
    }

    function test_setAnchorCommit() public {
        // this test contract is the bootstrap owner (initialize set it)
        gateway.setAnchor(bytes32(uint256(42)));
        assert(gateway.anchor() == bytes32(uint256(42)));
        vm.prank(vm.addr(0xBAD));
        vm.expectRevert();
        gateway.setAnchor(bytes32(uint256(1)));
    }

    function test_publishChunkAnchored_singlePiece() public {
        bytes memory data = "anchored payload";
        bytes32 id = bytes32(uint256(7));
        bytes[] memory pieces = new bytes[](1);
        pieces[0] = data;
        gateway.publishChunkAnchored(id, pieces);
        bytes memory got = gateway.fetchAnchored(id);
        assert(keccak256(got) == keccak256(data));
    }

    function test_publishChunkAnchored_multipiece() public {
        bytes32 id = bytes32(uint256(8));
        bytes memory a = new bytes(1000);
        bytes memory b = new bytes(500);
        for (uint256 i = 0; i < 1000; i++) a[i] = bytes1(uint8(i % 251));
        for (uint256 i = 0; i < 500; i++) b[i] = bytes1(uint8(i % 241));
        bytes[] memory pieces = new bytes[](2);
        pieces[0] = a;
        pieces[1] = b;
        gateway.publishChunkAnchored(id, pieces);
        bytes memory got = gateway.fetchAnchored(id);
        assert(keccak256(got) == keccak256(bytes.concat(a, b)));
    }

    function test_publishChunkAnchored_unknownReverts() public {
        vm.expectRevert();
        gateway.fetchAnchored(bytes32(uint256(99)));
    }

    function test_publishChunk_batchedEquivalence() public {
        // publishChunk (batched salt path) matches N publish calls
        bytes32 id = bytes32(uint256(9));
        bytes memory a = new bytes(600);
        bytes memory b = new bytes(400);
        for (uint256 i = 0; i < 600; i++) a[i] = bytes1(uint8(i % 253));
        for (uint256 i = 0; i < 400; i++) b[i] = bytes1(uint8(i % 247));
        bytes[] memory pieces = new bytes[](2);
        pieces[0] = a;
        pieces[1] = b;
        gateway.publishChunk(id, pieces);
        bytes memory got = gateway.fetch(id);
        assert(keccak256(got) == keccak256(bytes.concat(a, b)));
    }

    function test_publishChunkAnchored_realSizes() public {
        // two max-size pieces in one tx (195KB chunks arrive like this)
        bytes32 id = bytes32(uint256(12));
        bytes[] memory pieces = new bytes[](2);
        pieces[0] = new bytes(23552);
        pieces[1] = new bytes(23552);
        for (uint256 i = 0; i < 23552; i++) {
            pieces[0][i] = bytes1(uint8(i % 251));
            pieces[1][i] = bytes1(uint8((i * 7) % 251));
        }
        gateway.publishChunkAnchored(id, pieces);
        bytes memory got = gateway.fetchAnchored(id);
        assert(got.length == 47104);
        assert(keccak256(got) == keccak256(bytes.concat(pieces[0], pieces[1])));
    }

    function test_publishAnchoredPiece_incremental() public {
        // chunk too big for one tx: append pieces one tx each, 9 x 23552
        bytes32 id = bytes32(uint256(13));
        bytes[9] memory parts;
        for (uint256 p = 0; p < 9; p++) {
            parts[p] = new bytes(23552);
            for (uint256 i = 0; i < 23552; i++) parts[p][i] = bytes1(uint8((i + p * 11) % 251));
        }
        for (uint256 p = 0; p < 9; p++) gateway.publishAnchoredPiece(id, p, parts[p]);
        // overwriting an index reverts
        vm.expectRevert();
        gateway.publishAnchoredPiece(id, 0, parts[0]);
        bytes memory got = gateway.fetchAnchored(id);
        bytes memory want = bytes.concat(parts[0], parts[1], parts[2], parts[3], parts[4], parts[5], parts[6], parts[7], parts[8]);
        assert(got.length == want.length);
        assert(keccak256(got) == keccak256(want));
    }

    function test_gas_anchoredVsPerPiece() public {
        // 4-piece chunk: batched anchored path vs 4 publish calls
        bytes32 id = bytes32(uint256(10));
        bytes memory data = new bytes(4000);
        for (uint256 i = 0; i < 4000; i++) data[i] = bytes1(uint8(i % 251));

        bytes[] memory pieces = new bytes[](4);
        for (uint256 i = 0; i < 4; i++) {
            pieces[i] = new bytes(1000);
            for (uint256 j = 0; j < 1000; j++) pieces[i][j] = data[i * 1000 + j];
        }
        uint256 g0 = gasleft();
        gateway.publishChunkAnchored(id, pieces);
        uint256 anchoredGas = g0 - gasleft();

        bytes32 id2 = bytes32(uint256(11));
        uint256 g1 = gasleft();
        for (uint256 i = 0; i < 4; i++) {
            bytes32 salt = keccak256(abi.encodePacked(id2, i));
            gateway.publish(salt, pieces[i]);
        }
        uint256 perPieceGas = g1 - gasleft();

        emit GasLog("anchored 4-piece (create, 1 manifest slot)", anchoredGas);
        emit GasLog("per-piece 4x publish (create2, 4 slots)", perPieceGas);
        assert(anchoredGas < perPieceGas);
    }
}

/// O-7: blob payload anchor. The blob versioned hashes come from `blobhash(i)`,
/// so the commitment is to the actual blobs of the transaction.
interface VmBlobs {
    function blobhashes(bytes32[] calldata hashes) external;
}

contract PrawnaGatewayBlobTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    VmBlobs constant vmb = VmBlobs(address(uint160(uint256(keccak256("hevm cheat code")))));

    PrawnaGateway gateway;

    TestBeacon beaconSet;

    function setUp() public {
        // G-8: the gateway is a core behind a GovernedProxy over
        // MultiBeacon id prawna.Gateway (a test contract owns the structure).
        beaconSet = new TestBeacon(
            GovIds.GATEWAY, address(new PrawnaGateway()), address(this)
        );
        gateway = PrawnaGateway(
            payable(address(new GovernedProxy(
                address(beaconSet.beacon()),
                GovIds.GATEWAY,
                abi.encodeCall(PrawnaGateway.initialize, (address(this)))
            )))
        );
    }

    function _twoHashes() internal pure returns (bytes32[] memory hs) {
        hs = new bytes32[](2);
        hs[0] = bytes32(uint256(1));
        hs[1] = bytes32(uint256(2));
    }

    function test_setBlobAnchor_recordsBlobHashes() public {
        bytes32[] memory hs = _twoHashes();
        vmb.blobhashes(hs);
        gateway.setBlobAnchor(bytes32(uint256(0x1234)));
        assert(gateway.blobAnchor() == bytes32(uint256(0x1234)));
        assert(gateway.blobCount() == 2);
        bytes32[] memory got = gateway.blobHashes();
        assert(got.length == 2 && got[0] == hs[0] && got[1] == hs[1]);
    }

    function test_setBlobAnchor_requiresBlobs() public {
        // no blobhashes set: blobhash(0) is 0, so there is nothing to commit
        vm.expectRevert();
        gateway.setBlobAnchor(bytes32(uint256(1)));
    }

    function test_setBlobAnchor_onlyOwner() public {
        bytes32[] memory hs = _twoHashes();
        vmb.blobhashes(hs);
        vm.prank(vm.addr(0xBAD));
        vm.expectRevert();
        gateway.setBlobAnchor(bytes32(uint256(1)));
    }

    function test_setBlobAnchor_errorsWhenNoBlobs() public {
        bytes32[] memory empty = new bytes32[](0);
        vmb.blobhashes(empty);
        vm.expectRevert();
        gateway.setBlobAnchor(bytes32(uint256(7)));
    }

    function test_extendBlobAnchor_appendsHashes() public {
        bytes32[] memory first = new bytes32[](2);
        first[0] = bytes32(uint256(0xaa));
        first[1] = bytes32(uint256(0xbb));
        vmb.blobhashes(first);
        bytes32 root = bytes32(uint256(0xfeed));
        gateway.setBlobAnchor(root);
        assert(gateway.blobCount() == 2);

        // follow-up blob tx with two more blobs, same root
        bytes32[] memory more = new bytes32[](2);
        more[0] = bytes32(uint256(0xcc));
        more[1] = bytes32(uint256(0xdd));
        vmb.blobhashes(more);
        gateway.extendBlobAnchor(root);
        assert(gateway.blobCount() == 4);
        bytes32[] memory got = gateway.blobHashes();
        assert(got[2] == more[0] && got[3] == more[1]);
    }

    function test_extendBlobAnchor_rejectsWrongRoot() public {
        bytes32[] memory first = _twoHashes();
        vmb.blobhashes(first);
        gateway.setBlobAnchor(bytes32(uint256(0xabc)));
        vmb.blobhashes(first);
        vm.expectRevert();
        gateway.extendBlobAnchor(bytes32(uint256(0xdef)));
    }

    function test_extendBlobAnchor_requiresExistingAnchor() public {
        bytes32[] memory hs = _twoHashes();
        vmb.blobhashes(hs);
        vm.expectRevert();
        gateway.extendBlobAnchor(bytes32(uint256(1)));
    }

    function test_setBlobAnchor_replacesPreviousPayload() public {
        bytes32[] memory first = _twoHashes();
        vmb.blobhashes(first);
        gateway.setBlobAnchor(bytes32(uint256(1)));
        bytes32[] memory second = new bytes32[](1);
        second[0] = bytes32(uint256(0x99));
        vmb.blobhashes(second);
        gateway.setBlobAnchor(bytes32(uint256(2)));
        assert(gateway.blobCount() == 1);
        assert(gateway.blobHashes()[0] == second[0]);
        assert(gateway.blobAnchor() == bytes32(uint256(2)));
    }

    function test_blobBlocks_recordsBlockNumbers() public {
        bytes32[] memory hs = _twoHashes();
        vmb.blobhashes(hs);
        gateway.setBlobAnchor(bytes32(uint256(1)));
        uint256[] memory blocks = gateway.blobBlocks();
        assert(blocks.length == 1);
        assert(blocks[0] == block.number);
        // extending appends the follow-up tx's block
        vm.roll(block.number + 5);
        vmb.blobhashes(hs);
        gateway.extendBlobAnchor(bytes32(uint256(1)));
        blocks = gateway.blobBlocks();
        assert(blocks.length == 2);
        assert(blocks[1] == block.number);
    }

    // -- O-7 self-reposting ---------------------------------------------

    function test_repostBlobs_updatesLocations() public {
        bytes32[] memory hs = _twoHashes();
        vmb.blobhashes(hs);
        bytes32 root = bytes32(uint256(0x5eed));
        // NOTE: via_ir re-reads block.number across cheatcode calls, so pin
        // the publish block as a literal rather than a captured local.
        vm.roll(100);
        uint256 pubBlock = 100;
        gateway.setBlobAnchor(bytes32(uint256(0x5eed)));
        assert(gateway.blobLocations().length == 2);
        assert(gateway.blobLocationOf(0) == pubBlock);
        assert(gateway.blobLocationOf(1) == pubBlock);

        // someone re-posts blob index 1 in a later block
        vm.roll(1100);
        bytes32[] memory one = new bytes32[](1);
        one[0] = hs[1];
        vmb.blobhashes(one);
        uint256[] memory indices = new uint256[](1);
        indices[0] = 1;
        gateway.repostBlobs(root, indices);

        assert(gateway.blobAnchor() == root);
        assert(gateway.blobHashes()[1] == hs[1]);
        assert(gateway.blobLocationOf(1) == 1100);
        assert(gateway.blobLocationOf(0) == 100);
    }

    function test_repostBlobs_isPermissionless() public {
        bytes32[] memory hs = _twoHashes();
        vmb.blobhashes(hs);
        bytes32 root = bytes32(uint256(9));
        gateway.setBlobAnchor(root);

        vm.roll(500);
        vm.prank(vm.addr(0xBEEF)); // not the owner
        vmb.blobhashes(hs);
        uint256[] memory indices = new uint256[](2);
        indices[0] = 0;
        indices[1] = 1;
        gateway.repostBlobs(root, indices);
        assert(gateway.blobLocationOf(0) == 500);
    }

    function test_repostBlobs_rejectsWrongRoot() public {
        bytes32[] memory hs = _twoHashes();
        vmb.blobhashes(hs);
        gateway.setBlobAnchor(bytes32(uint256(1)));
        uint256[] memory indices = new uint256[](1);
        vmb.blobhashes(hs);
        vm.expectRevert(bytes("PrawnaGateway: wrong blob anchor"));
        gateway.repostBlobs(bytes32(uint256(2)), indices);
    }

    function test_repostBlobs_rejectsUnanchoredBlob() public {
        bytes32[] memory hs = _twoHashes();
        vmb.blobhashes(hs);
        gateway.setBlobAnchor(bytes32(uint256(1)));
        bytes32[] memory bogus = new bytes32[](1);
        bogus[0] = bytes32(uint256(0xdead));
        vmb.blobhashes(bogus);
        uint256[] memory indices = new uint256[](1);
        vm.expectRevert(bytes("PrawnaGateway: blob hash mismatch"));
        gateway.repostBlobs(bytes32(uint256(1)), indices);
    }

    function test_repostBlobs_rejectsBadIndex() public {
        bytes32[] memory hs = _twoHashes();
        vmb.blobhashes(hs);
        gateway.setBlobAnchor(bytes32(uint256(1)));
        vmb.blobhashes(hs);
        uint256[] memory indices = new uint256[](1);
        indices[0] = 5;
        vm.expectRevert(bytes("PrawnaGateway: bad index"));
        gateway.repostBlobs(bytes32(uint256(1)), indices);
    }

    function test_repostBlobs_rejectsExtraBlobs() public {
        bytes32[] memory hs = _twoHashes();
        vmb.blobhashes(hs);
        gateway.setBlobAnchor(bytes32(uint256(1)));
        vmb.blobhashes(hs); // two blobs in tx, but only one index supplied
        uint256[] memory indices = new uint256[](1);
        vm.expectRevert(bytes("PrawnaGateway: extra blobs in tx"));
        gateway.repostBlobs(bytes32(uint256(1)), indices);
    }

    function test_repostBlobs_requiresExistingAnchor() public {
        bytes32[] memory hs = _twoHashes();
        vmb.blobhashes(hs);
        uint256[] memory indices = new uint256[](1);
        vm.expectRevert(bytes("PrawnaGateway: wrong blob anchor"));
        gateway.repostBlobs(bytes32(uint256(1)), indices);
    }

    function test_setBlobAnchor_clearsRepostLocations() public {
        bytes32[] memory hs = _twoHashes();
        vmb.blobhashes(hs);
        vm.roll(200);
        gateway.setBlobAnchor(bytes32(uint256(1)));
        vm.roll(300);
        bytes32[] memory oneBlob = new bytes32[](1);
        oneBlob[0] = hs[0];
        vmb.blobhashes(oneBlob);
        uint256[] memory indices = new uint256[](1);
        gateway.repostBlobs(bytes32(uint256(1)), indices);
        assert(gateway.blobLocationOf(0) == 300);
        assert(gateway.blobLocationOf(1) == 200);
        // a brand-new payload resets the per-blob locations to the new block
        bytes32[] memory one = new bytes32[](1);
        one[0] = bytes32(uint256(0x99));
        vmb.blobhashes(one);
        vm.roll(400);
        gateway.setBlobAnchor(bytes32(uint256(2)));
        assert(gateway.blobLocations().length == 1);
        assert(gateway.blobLocationOf(0) == 400);
    }

    function test_blobAnchorIndependentOfAnchor() public {
        // the code-anchor and the blob-anchor are separate commitments
        gateway.setAnchor(bytes32(uint256(0x1111)));
        bytes32[] memory hs = _twoHashes();
        vmb.blobhashes(hs);
        gateway.setBlobAnchor(bytes32(uint256(0x2222)));
        assert(gateway.anchor() == bytes32(uint256(0x1111)));
        assert(gateway.blobAnchor() == bytes32(uint256(0x2222)));
    }
}

/// O-7 ZK-free blob verification: the gateway verifies an EIP-4844 blob KZG
/// proof in-EVM and checks the versioned hash against the on-chain blob anchor.
contract PrawnaGatewayBlobKzgTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    VmBlobs constant vmb = VmBlobs(address(uint160(uint256(keccak256("hevm cheat code")))));

    // kzg-wasm vector: blob element i = i+1 for i in 0..4095
    bytes constant COMMITMENT =
        hex"A3C9330A06642467615C00EF352B887068536B670FD7BDAE362414D378CF1B3A88FE3EB4264A88612814AECF8FD6ACFC";
    bytes constant PROOF =
        hex"989736AB512D1B159D388E5187B68554DEDE1E48257E1DE7B6959F58C61CA004390493B0E399C852241928993A2CDD1C";
    bytes32 constant VHASH = 0x01d50a91f3d499e2edd1fed6a705e0b3e0266a8f2d44762ef9914e69a01ec241;

    PrawnaGateway gateway;

    TestBeacon beaconSet;

    function setUp() public {
        // G-8: the gateway is a core behind a GovernedProxy over
        // MultiBeacon id prawna.Gateway (a test contract owns the structure).
        beaconSet = new TestBeacon(
            GovIds.GATEWAY, address(new PrawnaGateway()), address(this)
        );
        gateway = PrawnaGateway(
            payable(address(new GovernedProxy(
                address(beaconSet.beacon()),
                GovIds.GATEWAY,
                abi.encodeCall(PrawnaGateway.initialize, (address(this)))
            )))
        );
    }

    function _blob() internal pure returns (bytes memory blob) {
        blob = new bytes(131072);
        for (uint256 i = 0; i < 4096; i++) {
            uint256 v = i + 1;
            assembly { mstore(add(add(blob, 32), mul(i, 32)), v) }
        }
    }

    function _anchorVhash() internal {
        bytes32[] memory hs = new bytes32[](1);
        hs[0] = VHASH;
        vmb.blobhashes(hs);
        gateway.setBlobAnchor(keccak256("manifest"));
    }

    function test_verifyBlob_acceptsAnchoredValidProof() public {
        _anchorVhash();
        bytes memory blob = _blob();
        bytes32 vh = gateway.verifyBlob(blob, COMMITMENT, PROOF);
        assert(vh == VHASH);
    }

    function test_verifyBlob_rejectsUnanchoredBlob() public {
        // no blob anchor set: the valid proof must still be refused
        bytes memory blob = _blob();
        vm.expectRevert(bytes("PrawnaGateway: blob not in anchor"));
        gateway.verifyBlob(blob, COMMITMENT, PROOF);
        assert(!gateway.isAnchoredBlob(VHASH));
    }

    function test_verifyBlob_rejectsTamperedProof() public {
        _anchorVhash();
        bytes memory blob = _blob();
        bytes memory proof = PROOF;
        proof[47] = bytes1(uint8(proof[47]) ^ 1);
        vm.expectRevert();
        gateway.verifyBlob(blob, COMMITMENT, proof);
    }

    function test_verifyBlob_rejectsTamperedBlob() public {
        _anchorVhash();
        bytes memory blob = _blob();
        blob[63] = bytes1(uint8(blob[63]) ^ 1);
        vm.expectRevert();
        gateway.verifyBlob(blob, COMMITMENT, PROOF);
    }

    function test_isAnchoredBlob_reflectsSet() public {
        assert(!gateway.isAnchoredBlob(VHASH));
        _anchorVhash();
        assert(gateway.isAnchoredBlob(VHASH));
        assert(!gateway.isAnchoredBlob(bytes32(uint256(1))));
    }

    function test_gas_verifyBlob() public {
        _anchorVhash();
        bytes memory blob = _blob();
        uint256 g0 = gasleft();
        gateway.verifyBlob(blob, COMMITMENT, PROOF);
        uint256 used = g0 - gasleft();
        assert(used < 5_000_000);
        // expose the measurement
        assert(used > 0);
    }
}
