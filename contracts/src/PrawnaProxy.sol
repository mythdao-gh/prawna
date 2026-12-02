// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title PrawnaProxy — minimal ERC-1967 UUPS proxy for PrawnaGateway.
/// @notice Deploy with the logic address; all calls delegate. Upgrades are
/// authorized by the logic contract's `authorizeUpgrade` (owner-gated).
contract PrawnaProxy {
    /// ERC-1967 implementation slot
    bytes32 internal constant IMPLEMENTATION_SLOT =
        0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc;

    error UpgradeDenied();

    constructor(address logic, bytes memory initData) {
        _setImplementation(logic);
        if (initData.length > 0) {
            (bool ok, bytes memory err) = logic.delegatecall(initData);
            if (!ok) {
                assembly {
                    revert(add(err, 0x20), mload(err))
                }
            }
        }
    }

    /// @notice UUPS upgrade: anyone can call, but the current logic must
    /// authorize (only its owner does). The authorization runs by
    /// DELEGATECALL so msg.sender is the real caller and owner storage is
    /// the proxy's.
    function upgradeTo(address newLogic) external {
        (bool ok, ) = _implementation().delegatecall(
            abi.encodeWithSignature("authorizeUpgrade(address)", newLogic)
        );
        if (!ok) revert UpgradeDenied();
        _setImplementation(newLogic);
    }

    function _implementation() internal view returns (address impl) {
        assembly {
            impl := sload(IMPLEMENTATION_SLOT)
        }
    }

    function _setImplementation(address impl) internal {
        assembly {
            sstore(IMPLEMENTATION_SLOT, impl)
        }
    }

    fallback() external payable {
        address impl = _implementation();
        assembly {
            calldatacopy(0, 0, calldatasize())
            let result := delegatecall(gas(), impl, 0, calldatasize(), 0, 0)
            returndatacopy(0, 0, returndatasize())
            switch result
            case 0 { revert(0, returndatasize()) }
            default { return(0, returndatasize()) }
        }
    }

    receive() external payable {}
}
