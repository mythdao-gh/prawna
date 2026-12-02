// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {PrawnaGateway} from "../src/PrawnaGateway.sol";
import {PrawnaProxy} from "../src/PrawnaProxy.sol";

/// Minimal cheatcode interface (no forge-std dependency — compartment rule)
interface Vm {
    function prank(address) external;
    function expectRevert() external;
    function addr(uint256) external returns (address);
}

contract PrawnaGatewayTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    PrawnaGateway gateway;

    function setUp() public {
        gateway = new PrawnaGateway();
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

    function test_ownershipTransfer() public {
        address alice = vm.addr(1);
        gateway.transferOwnership(alice);
        vm.prank(alice);
        gateway.publish(keccak256(abi.encodePacked(bytes32(uint256(9)), uint256(0))), "y");
        assertEq(gateway.fetch(bytes32(uint256(9))), bytes("y"));
    }

    function test_upgradeViaProxy() public {
        PrawnaGateway logic = new PrawnaGateway();
        PrawnaProxy proxy = new PrawnaProxy(
            address(logic),
            abi.encodeWithSignature("initialize(address)", address(this))
        );
        PrawnaGateway throughProxy = PrawnaGateway(payable(address(proxy)));
        throughProxy.publish(keccak256(abi.encodePacked(bytes32(uint256(7)), uint256(0))), "v1-data");

        PrawnaGateway logicV2 = new PrawnaGateway();
        proxy.upgradeTo(address(logicV2));
        // chunk data survives the upgrade (storage lives in the proxy)
        assertEq(throughProxy.fetch(bytes32(uint256(7))), bytes("v1-data"));
    }

    function test_nonOwnerCannotUpgrade() public {
        PrawnaGateway logic = new PrawnaGateway();
        PrawnaProxy proxy = new PrawnaProxy(
            address(logic),
            abi.encodeWithSignature("initialize(address)", address(this))
        );
        PrawnaGateway logicV2 = new PrawnaGateway();
        vm.prank(vm.addr(2));
        vm.expectRevert();
        proxy.upgradeTo(address(logicV2));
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
