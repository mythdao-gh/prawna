import { _isL2, isCanonicalDeployment, getCanonicalMultiSendCallOnlyAddress } from "../../@safe-global/utils/services/contracts/deployments.js";
import { getAndValidateSafeSDK, getSafeProvider } from "../tx/tx-sender/sdk.js";
import { SafeProvider, getCompatibilityFallbackHandlerContract, getMultiSendCallOnlyContract, getSafeContract, getSafeProxyFactoryContract, getSignMessageLibContract } from "../../stubs/@safe-global__protocol-kit.js";
import { getSafeSDK } from "../../hooks/coreSDK/safeCoreSDK.js";
import semver from "../../stubs/semver.js";
import { getLatestSafeVersion } from "../../@safe-global/utils/utils/chains.js";
import { _getValidatedGetContractProps } from "../../@safe-global/utils/services/contracts/safeContracts.js";
// GnosisSafe
const getGnosisSafeContract = async (safe, safeProvider) => {
	// For unsupported mastercopies, use the SDK version if available
	let version = safe.version;
	if (!version) {
		const safeSDK = getSafeSDK();
		version = safeSDK?.getContractVersion() ?? null;
	}
	return getSafeContract({
		safeProvider,
		safeVersion: _getValidatedGetContractProps(version).safeVersion,
		customSafeAddress: safe.address.value
	});
};
export const getReadOnlyCurrentGnosisSafeContract = async (safe, scope) => {
	const safeSDK = getAndValidateSafeSDK(scope);
	const safeProvider = safeSDK.getSafeProvider();
	return getGnosisSafeContract(safe, safeProvider);
};
export const getCurrentGnosisSafeContract = async (safe, provider) => {
	const safeProvider = new SafeProvider({ provider });
	return getGnosisSafeContract(safe, safeProvider);
};
export const getReadOnlyGnosisSafeContract = async (chain, safeVersion, isL1) => {
	const version = safeVersion ?? getLatestSafeVersion(chain);
	const safeProvider = getSafeProvider();
	const isL1SafeSingleton = isL1 ?? !_isL2(chain, _getValidatedGetContractProps(version).safeVersion);
	return getSafeContract({
		safeProvider,
		safeVersion: _getValidatedGetContractProps(version).safeVersion,
		isL1SafeSingleton
	});
};
// MultiSend
export const _getMinimumMultiSendCallOnlyVersion = (safeVersion) => {
	const INITIAL_CALL_ONLY_VERSION = "1.3.0";
	if (!safeVersion) {
		return INITIAL_CALL_ONLY_VERSION;
	}
	return semver.gte(safeVersion, INITIAL_CALL_ONLY_VERSION) ? safeVersion : INITIAL_CALL_ONLY_VERSION;
};
export const getReadOnlyMultiSendCallOnlyContract = async (safeVersion, chainId, implementationAddress, scope) => {
	const safeSDK = getAndValidateSafeSDK(scope);
	const safeProvider = safeSDK.getSafeProvider();
	// For unsupported mastercopies, use the SDK version if available
	const version = safeVersion ?? safeSDK.getContractVersion();
	// On zkSync, if the Safe uses a canonical (EVM bytecode) mastercopy,
	// we must use canonical auxiliary contracts because EVM contracts
	// cannot delegatecall to EraVM contracts.
	let customContractAddress;
	if (chainId && implementationAddress && isCanonicalDeployment(implementationAddress, chainId, version)) {
		customContractAddress = getCanonicalMultiSendCallOnlyAddress(version);
	}
	return getMultiSendCallOnlyContract({
		safeProvider,
		safeVersion: _getValidatedGetContractProps(version).safeVersion,
		customContracts: customContractAddress ? { multiSendCallOnlyAddress: customContractAddress } : undefined
	});
};
// GnosisSafeProxyFactory
export const getReadOnlyProxyFactoryContract = async (safeVersion, contractAddress) => {
	const safeProvider = getSafeProvider();
	// For unsupported mastercopies, use the SDK version if available
	let version = safeVersion;
	if (!version) {
		const safeSDK = getSafeSDK();
		version = safeSDK?.getContractVersion() ?? null;
	}
	return getSafeProxyFactoryContract({
		safeProvider,
		safeVersion: _getValidatedGetContractProps(version).safeVersion,
		customContracts: contractAddress ? { safeProxyFactoryAddress: contractAddress } : undefined
	});
};
// Fallback handler
export const getReadOnlyFallbackHandlerContract = async (safeVersion) => {
	const safeProvider = getSafeProvider();
	// For unsupported mastercopies, use the SDK version if available
	let version = safeVersion;
	if (!version) {
		const safeSDK = getSafeSDK();
		version = safeSDK?.getContractVersion() ?? null;
	}
	return getCompatibilityFallbackHandlerContract({
		safeProvider,
		safeVersion: _getValidatedGetContractProps(version).safeVersion
	});
};
// Sign messages deployment
export const getReadOnlySignMessageLibContract = async (safeVersion) => {
	const safeSDK = getSafeSDK();
	if (!safeSDK) {
		throw new Error("Safe SDK not found.");
	}
	const safeProvider = safeSDK.getSafeProvider();
	// For unsupported mastercopies, use the SDK version if available
	const version = safeVersion ?? safeSDK.getContractVersion();
	return getSignMessageLibContract({
		safeProvider,
		safeVersion: _getValidatedGetContractProps(version).safeVersion
	});
};
