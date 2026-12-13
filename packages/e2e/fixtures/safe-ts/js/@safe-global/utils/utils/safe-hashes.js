import { TypedDataEncoder } from "../../../stubs/ethers.js";
import semverSatisfies from "../../../stubs/semver.js";
import { getEip712MessageTypes, getEip712TxTypes } from "../../../stubs/@safe-global__protocol-kit.js";
import { generateSafeMessageMessage } from "./safe-messages.js";
const NEW_DOMAIN_TYPE_HASH_VERSION = ">=1.3.0";
const NEW_SAFE_TX_TYPE_HASH_VERSION = ">=1.0.0";
export const getDomainHash = ({ chainId, safeAddress, safeVersion }) => {
	const includeChainId = semverSatisfies(safeVersion, NEW_DOMAIN_TYPE_HASH_VERSION);
	return TypedDataEncoder.hashDomain({
		...includeChainId && { chainId },
		verifyingContract: safeAddress
	});
};
export const getSafeTxMessageHash = ({ safeVersion, safeTxData }) => {
	const usesBaseGas = semverSatisfies(safeVersion, NEW_SAFE_TX_TYPE_HASH_VERSION);
	const SafeTx = getEip712TxTypes(safeVersion).SafeTx;
	// Clone to not modify the original
	const tx = { ...safeTxData };
	if (!usesBaseGas) {
		tx.dataGas = tx.baseGas;
		delete tx.baseGas;
		SafeTx[5].name = "dataGas";
	}
	return TypedDataEncoder.hashStruct("SafeTx", { SafeTx }, tx);
};
export const getSafeMessageMessageHash = ({ message, safeVersion }) => {
	const SafeMessage = getEip712MessageTypes(safeVersion).SafeMessage;
	return TypedDataEncoder.hashStruct("SafeMessage", { SafeMessage }, { message: generateSafeMessageMessage(message) });
};
