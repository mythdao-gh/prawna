import { hashMessage } from "../../../stubs/ethers.js";
import { gte } from "../../../stubs/semver.js";
import { adjustVInSignature } from "../../../stubs/@safe-global__protocol-kit.js";
import { hashTypedData } from "./web3.js";
import { isValidAddress } from "./validation.js";
import { FEATURES } from "./chains.js";
import { hasFeature } from "./chains.js";
import { SigningMethod } from "../../../stubs/@safe-global__types-kit.js";
/*
* From v1.3.0, EIP-1271 support was moved to the CompatibilityFallbackHandler.
* Also 1.3.0 introduces the chainId in the domain part of the SafeMessage
*/
const EIP1271_FALLBACK_HANDLER_SUPPORTED_SAFE_VERSION = "1.3.0";
const EIP1271_SUPPORTED_SAFE_VERSION = "1.0.0";
const EIP1271_OFFCHAIN_SUPPORTED_SAFE_APPS_SDK_VERSION = "7.11.0";
/*
* From v1.5.0, a Safe checks the signature of an owner that is a contract with the message hash
* (isValidSignature(bytes32)). Below it, the owner gets the message preimage, which a Safe signer never signs.
*/
const SAFE_SIGNER_MESSAGES_SUPPORTED_SAFE_VERSION = "1.5.0";
/** Whether a Safe of `safeVersion` accepts a message signature from an owner that is itself a Safe */
export const isSafeSignerMessageSupported = (safeVersion) => !safeVersion || gte(safeVersion, SAFE_SIGNER_MESSAGES_SUPPORTED_SAFE_VERSION);
const isHash = (payload) => /^0x[a-f0-9]+$/i.test(payload);
/*
* Typeguard for EIP712TypedData
*
*/
export const isEIP712TypedData = (obj) => {
	return typeof obj === "object" && obj != null && "domain" in obj && "types" in obj && "message" in obj;
};
export const isBlindSigningPayload = (obj) => !isEIP712TypedData(obj) && isHash(obj);
export const generateSafeMessageMessage = (message) => {
	return typeof message === "string" ? hashMessage(message) : hashTypedData(message);
};
/**
* Generates `SafeMessage` typed data for EIP-712
* https://github.com/safe-global/safe-contracts/blob/main/contracts/handler/CompatibilityFallbackHandler.sol#L12
* @param safe Safe which will sign the message
* @param message Message to sign
* @returns `SafeMessage` types for signing
*/
export const generateSafeMessageTypedData = ({ version, chainId, address }, message) => {
	if (!version) {
		throw Error("Cannot create SafeMessage without version information");
	}
	const isHandledByFallbackHandler = gte(version, EIP1271_FALLBACK_HANDLER_SUPPORTED_SAFE_VERSION);
	return {
		domain: isHandledByFallbackHandler ? {
			chainId: Number(chainId),
			verifyingContract: address.value
		} : { verifyingContract: address.value },
		types: { SafeMessage: [{
			name: "message",
			type: "bytes"
		}] },
		message: { message: generateSafeMessageMessage(message) },
		primaryType: "SafeMessage"
	};
};
export const generateSafeMessageHash = (safe, message) => {
	const typedData = generateSafeMessageTypedData(safe, message);
	return hashTypedData(typedData);
};
export const isOffchainEIP1271Supported = ({ version, fallbackHandler }, chain, sdkVersion) => {
	if (!version) {
		return false;
	}
	// check feature toggle
	if (!chain || !hasFeature(chain, FEATURES.EIP1271)) {
		return false;
	}
	// If the Safe apps sdk does not support off-chain signing yet
	if (sdkVersion && !gte(sdkVersion, EIP1271_OFFCHAIN_SUPPORTED_SAFE_APPS_SDK_VERSION)) {
		return false;
	}
	// Check if Safe has fallback handler
	const isHandledByFallbackHandler = gte(version, EIP1271_FALLBACK_HANDLER_SUPPORTED_SAFE_VERSION);
	if (isHandledByFallbackHandler) {
		// We only check if any fallback Handler is set as we expect / assume that users who overwrite the fallback handler by a custom one know what they are doing
		return fallbackHandler !== null && typeof fallbackHandler !== "undefined" && isValidAddress(fallbackHandler.value);
	}
	// check if Safe version supports EIP-1271
	return gte(version, EIP1271_SUPPORTED_SAFE_VERSION);
};
export const tryOffChainMsgSigning = async (signer, safe, message) => {
	const typedData = generateSafeMessageTypedData(safe, message);
	const signature = await signer.signTypedData(typedData.domain, typedData.types, typedData.message);
	// V needs adjustment when signing with ledger / trezor through metamask
	return adjustVInSignature(SigningMethod.ETH_SIGN_TYPED_DATA, signature);
};
