// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {MultiBeacon} from "governance/MultiBeacon.sol";
import {IGovernanceStructure} from "governance/IGovernanceStructure.sol";
import {OwnedStructure} from "governance/structures/OwnedStructure.sol";
import {GovernedProxy} from "governance/GovernedProxy.sol";
import {OwnedAuthority} from "governance/OwnedAuthority.sol";

/// G-8 fixture: a prawna contract as a GovernedProxy over its MultiBeacon id.
/// One beacon per set (the plan says gateway and BlobGate must not share a
/// governance decision, so each gets its own MultiBeacon + id).
library GovIds {
    bytes32 internal constant GATEWAY = keccak256("prawna.Gateway");
    bytes32 internal constant BLOB_GATE = keccak256("prawna.BlobGate");
}

/// Deploy a MultiBeacon with an OwnedStructure (the test contract owns it) and
/// one registered core. Returns the beacon; the caller wraps a GovernedProxy.
contract TestBeacon {
    MultiBeacon public immutable beacon;
    OwnedStructure public immutable structure;
    /// the test contract that may drive upgrades (mimics a governance decision)
    address public immutable controller;

    constructor(bytes32 id, address core, address controller_) {
        controller = controller_;
        // the beacon is its own structure owner (so it can register the first
        // core); `upgrade` is controller-gated to stand in for a vote.
        structure = new OwnedStructure(address(this));
        beacon = new MultiBeacon(IGovernanceStructure(address(structure)));
        beacon.registerCore(id, core, "");
    }

    /// Upgrades the implementation for `id` (controller only — stands in for a
    /// passed governance decision).
    function upgrade(bytes32 id, address next) external {
        if (msg.sender != controller) revert("not controller");
        beacon.setImplementation(id, next, "");
    }

    function structureOf(bytes32 id) external view returns (address) {
        return address(beacon.structureOf(id));
    }
}
