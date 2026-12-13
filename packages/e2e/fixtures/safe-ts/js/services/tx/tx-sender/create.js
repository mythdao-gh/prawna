import { getReadOnlyGnosisSafeContract } from "../../contracts/safeContracts.js";
import { SENTINEL_ADDRESS } from "../../../@safe-global/utils/utils/constants.js";
import { toSafeSignature } from "../../../@safe-global/utils/utils/safeTransaction.js";
import { getTransactionDetails } from "../../../utils/transactions.js";
import extractTxInfo from "../extractTxInfo.js";
import { getAndValidateSafeSDK } from "./sdk.js";
/**
* Create a transaction from raw params
*/
export const createTx = async (txParams, nonce, scope) => {
	if (nonce !== undefined) txParams = {
		...txParams,
		nonce
	};
	if (Number.isNaN(txParams.safeTxGas) || txParams.safeTxGas === "NaN") txParams = {
		...txParams,
		safeTxGas: "0"
	};
	const safeSDK = getAndValidateSafeSDK(scope);
	return safeSDK.createTransaction({ transactions: [txParams] });
};
/**
* Create a multiSendCallOnly transaction from an array of MetaTransactionData and options
* If only one tx is passed it will be created without multiSend and without onlyCalls.
*/
export const createMultiSendCallOnlyTx = async (txParams, scope) => {
	const safeSDK = getAndValidateSafeSDK(scope);
	return safeSDK.createTransaction({
		transactions: txParams,
		onlyCalls: true
	});
};
export const createRemoveOwnerTx = async (txParams) => {
	const safeSDK = getAndValidateSafeSDK();
	return safeSDK.createRemoveOwnerTx(txParams);
};
export const createAddOwnerTx = async (chain, isDeployed, txParams) => {
	const safeSDK = getAndValidateSafeSDK();
	if (isDeployed) return safeSDK.createAddOwnerTx(txParams);
	const safeVersion = safeSDK.getContractVersion();
	const contract = await getReadOnlyGnosisSafeContract(chain, safeVersion);
	// @ts-ignore
	const data = contract.encode("addOwnerWithThreshold", [txParams.ownerAddress, txParams.threshold]);
	const tx = {
		to: await safeSDK.getAddress(),
		value: "0",
		data
	};
	return safeSDK.createTransaction({ transactions: [tx] });
};
export const createSwapOwnerTx = async (chain, isDeployed, txParams) => {
	const safeSDK = getAndValidateSafeSDK();
	if (isDeployed) return safeSDK.createSwapOwnerTx(txParams);
	const safeVersion = safeSDK.getContractVersion();
	const contract = await getReadOnlyGnosisSafeContract(chain, safeVersion);
	// @ts-ignore SwapOwnerTxParams is a union type and the method expects a specific one
	const data = contract.encode("swapOwner", [
		SENTINEL_ADDRESS,
		txParams.oldOwnerAddress,
		txParams.newOwnerAddress
	]);
	const tx = {
		to: await safeSDK.getAddress(),
		value: "0",
		data
	};
	return safeSDK.createTransaction({ transactions: [tx] });
};
export const createUpdateThresholdTx = async (threshold) => {
	const safeSDK = getAndValidateSafeSDK();
	return safeSDK.createChangeThresholdTx(threshold);
};
export const createRemoveModuleTx = async (moduleAddress) => {
	const safeSDK = getAndValidateSafeSDK();
	return safeSDK.createDisableModuleTx(moduleAddress);
};
export const createRemoveGuardTx = async () => {
	const safeSDK = getAndValidateSafeSDK();
	return safeSDK.createDisableGuardTx();
};
/**
* Create a rejection tx
*/
export const createRejectTx = async (nonce, scope) => {
	const safeSDK = getAndValidateSafeSDK(scope);
	return safeSDK.createRejectionTransaction(nonce);
};
/**
* Prepare a SafeTransaction from Client Gateway / Tx Queue
*/
export const createExistingTx = async (chainId, txId, txDetails, scope) => {
	// Get the tx details from the backend if not provided
	txDetails = txDetails || await getTransactionDetails(chainId, txId);
	// Convert them to the Core SDK tx params
	const { txParams, signatures } = extractTxInfo(txDetails);
	// Create a tx and add pre-approved signatures
	const safeTx = await createTx(txParams, txParams.nonce, scope);
	Object.entries(signatures).forEach(([signer, data]) => {
		safeTx.addSignature(toSafeSignature(signer, data));
	});
	return safeTx;
};
