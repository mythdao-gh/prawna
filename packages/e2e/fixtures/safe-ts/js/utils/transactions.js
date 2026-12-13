import { ConflictType, TransactionListItemType } from "../@safe-global/store/gateway/types.js";
import { cgwApi } from "../@safe-global/store/gateway/AUTO_GENERATED/transactions.js";
import { cgwApi as estimationsApi } from "../@safe-global/store/gateway/AUTO_GENERATED/estimations.js";
import { cgwApi as safesApi } from "../@safe-global/store/gateway/AUTO_GENERATED/safes.js";
import { isERC20Transfer, isModuleDetailedExecutionInfo, isMultisigDetailedExecutionInfo, isMultisigExecutionInfo, isTransactionQueuedItem, isTransferTxInfo, isTxQueued } from "./transaction-guards.js";
import { getReadOnlyGnosisSafeContract } from "../services/contracts/safeContracts.js";
import extractTxInfo from "../services/tx/extractTxInfo.js";
import { OperationType } from "../stubs/@safe-global__types-kit.js";
import uniqBy from "../stubs/lodash.js";
import { Errors, logError } from "../services/exceptions/index.js";
import { isMultiSendCalldata } from "./transaction-calldata.js";
import { decodeMultiSendData } from "../stubs/@safe-global__protocol-kit.js";
import { getOriginPath } from "../@safe-global/utils/utils/url.js";
import { FEATURES, hasFeature } from "../@safe-global/utils/utils/chains.js";
import { getStoreInstance } from "../store/index.js";
// Re-exported from tx-details.ts to avoid pulling heavy deps into the bundle
import { getTransactionDetails } from "./tx-details.js";
export { getTransactionDetails };
/**
* Delete a transaction from the gateway using RTK Query.
* This function can be used in non-React contexts (e.g., async functions, services).
* It dispatches the mutation and waits for the result.
*
* @param chainId - The chain ID where the transaction exists
* @param safeTxHash - The Safe transaction hash to delete
* @param signature - Signature proving authorization to delete the transaction
* @throws Error if the store is not initialized or if the request fails
*/
export const deleteTransaction = async (chainId, safeTxHash, signature) => {
	const store = getStoreInstance();
	await store.dispatch(cgwApi.endpoints.transactionsDeleteTransactionV1.initiate({
		chainId,
		safeTxHash,
		deleteTransactionDto: { signature }
	})).unwrap();
};
const getCursor = (pageUrl) => {
	return pageUrl ? new URL(pageUrl).searchParams.get("cursor") || undefined : undefined;
};
/**
* Fetch module transactions from the gateway using RTK Query.
* This function can be used in non-React contexts (e.g., async functions, services).
* It dispatches the query and waits for the result.
*
* @param chainId - The chain ID where the Safe exists
* @param safeAddress - The Safe address
* @param query - Optional query parameters (to, module, transaction_hash)
* @param pageUrl - Optional pagination URL
* @returns The module transaction page
* @throws Error if the store is not initialized or if the request fails
*/
export const getModuleTransactions = async (chainId, safeAddress, query, pageUrl) => {
	const store = getStoreInstance();
	const cursor = getCursor(pageUrl);
	const result = await store.dispatch(cgwApi.endpoints.transactionsGetModuleTransactionsV1.initiate({
		chainId,
		safeAddress,
		to: query?.to,
		module: query?.module,
		transactionHash: query?.transaction_hash,
		cursor
	}, { forceRefetch: true })).unwrap();
	return result;
};
/**
* Fetch incoming transfers from the gateway using RTK Query.
* This function can be used in non-React contexts (e.g., async functions, services).
* It dispatches the query and waits for the result.
*
* @param chainId - The chain ID where the Safe exists
* @param safeAddress - The Safe address
* @param query - Optional query parameters (trusted, execution_date__gte, execution_date__lte, to, value, token_address)
* @param pageUrl - Optional pagination URL
* @returns The incoming transfer page
* @throws Error if the store is not initialized or if the request fails
*/
export const getIncomingTransfers = async (chainId, safeAddress, query, pageUrl) => {
	const store = getStoreInstance();
	const cursor = getCursor(pageUrl);
	const result = await store.dispatch(cgwApi.endpoints.transactionsGetIncomingTransfersV1.initiate({
		chainId,
		safeAddress,
		trusted: query?.trusted,
		executionDateGte: query?.execution_date__gte,
		executionDateLte: query?.execution_date__lte,
		to: query?.to,
		value: query?.value,
		tokenAddress: query?.token_address,
		cursor
	}, { forceRefetch: true })).unwrap();
	return result;
};
/** Unlike multisig transactions, `to` matches the recipient of each transfer */
export const getOutgoingTransfers = async (chainId, safeAddress, query, pageUrl) => {
	const store = getStoreInstance();
	const cursor = getCursor(pageUrl);
	return store.dispatch(cgwApi.endpoints.transactionsGetOutgoingTransfersV1.initiate({
		chainId,
		safeAddress,
		trusted: query?.trusted,
		executionDateGte: query?.execution_date__gte,
		executionDateLte: query?.execution_date__lte,
		to: query?.to,
		tokenAddress: query?.token_address,
		cursor
	}, { forceRefetch: true })).unwrap();
};
/**
* Fetch multisig transactions from the gateway using RTK Query.
* This function can be used in non-React contexts (e.g., async functions, services).
* It dispatches the query and waits for the result.
*
* @param chainId - The chain ID where the Safe exists
* @param safeAddress - The Safe address
* @param query - Optional query parameters (execution_date__gte, execution_date__lte, to, value, nonce, executed)
* @param pageUrl - Optional pagination URL
* @returns The multisig transaction page
* @throws Error if the store is not initialized or if the request fails
*/
export const getMultisigTransactions = async (chainId, safeAddress, query, pageUrl) => {
	const store = getStoreInstance();
	const cursor = getCursor(pageUrl);
	// Convert executed string to boolean if needed (for backwards compatibility with old SDK)
	const executed = query?.executed !== undefined ? typeof query.executed === "string" ? query.executed === "true" : query.executed : undefined;
	const result = await store.dispatch(cgwApi.endpoints.transactionsGetMultisigTransactionsV1.initiate({
		chainId,
		safeAddress,
		executionDateGte: query?.execution_date__gte,
		executionDateLte: query?.execution_date__lte,
		to: query?.to,
		value: query?.value,
		nonce: query?.nonce,
		executed,
		cursor
	}, { forceRefetch: true })).unwrap();
	return result;
};
/**
* Fetch transaction history from the gateway using RTK Query.
* This function can be used in non-React contexts (e.g., async functions, services).
* It dispatches the query and waits for the result.
*
* @param chainId - The chain ID where the Safe exists
* @param safeAddress - The Safe address
* @param query - Optional query parameters (timezone, trusted, imitation)
* @param pageUrl - Optional pagination URL
* @returns The transaction history page
* @throws Error if the store is not initialized or if the request fails
*/
export const getTransactionHistory = async (chainId, safeAddress, query, pageUrl) => {
	const store = getStoreInstance();
	const cursor = getCursor(pageUrl);
	const result = await store.dispatch(cgwApi.endpoints.transactionsGetTransactionsHistoryV1.initiate({
		chainId,
		safeAddress,
		timezone: query?.timezone,
		trusted: query?.trusted,
		imitation: query?.imitation,
		cursor
	}, { forceRefetch: true })).unwrap();
	return result;
};
/**
* Fetch Safe nonces from the gateway using RTK Query.
* This function can be used in non-React contexts (e.g., async functions, services).
* It dispatches the query and waits for the result.
*
* @param chainId - The chain ID where the Safe exists
* @param safeAddress - The Safe address
* @returns The Safe nonces (current and recommended)
* @throws Error if the store is not initialized or if the request fails
*/
export const getNonces = async (chainId, safeAddress) => {
	const store = getStoreInstance();
	const result = await store.dispatch(safesApi.endpoints.safesGetNoncesV1.initiate({
		chainId,
		safeAddress
	}, { forceRefetch: true })).unwrap();
	return result;
};
/**
* Post Safe gas estimation to the gateway using RTK Query.
* This function can be used in non-React contexts (e.g., async functions, services).
* It dispatches the mutation and waits for the result.
*
* @param chainId - The chain ID where the Safe exists
* @param safeAddress - The Safe address
* @param estimationData - Transaction details for gas estimation
* @returns The estimation response with recommended nonce and safeTxGas
* @throws Error if the store is not initialized or if the request fails
*/
export const postSafeGasEstimation = async (chainId, safeAddress, estimationData) => {
	const store = getStoreInstance();
	const result = await store.dispatch(estimationsApi.endpoints.estimationsGetEstimationV2.initiate({
		chainId,
		address: safeAddress,
		getEstimationDto: estimationData
	})).unwrap();
	return result;
};
export const makeTxFromDetails = (txDetails) => {
	const getMissingSigners = ({ signers, confirmations, confirmationsRequired }) => {
		if (confirmations.length >= confirmationsRequired) return;
		const missingSigners = signers.filter(({ value }) => {
			const hasConfirmed = confirmations?.some(({ signer }) => signer?.value === value);
			return !hasConfirmed;
		});
		return missingSigners.length > 0 ? missingSigners : undefined;
	};
	const getMultisigExecutionInfo = ({ detailedExecutionInfo }) => {
		if (!isMultisigDetailedExecutionInfo(detailedExecutionInfo)) return undefined;
		return {
			type: detailedExecutionInfo.type,
			nonce: detailedExecutionInfo.nonce,
			confirmationsRequired: detailedExecutionInfo.confirmationsRequired,
			confirmationsSubmitted: detailedExecutionInfo.confirmations?.length ?? 0,
			missingSigners: getMissingSigners(detailedExecutionInfo)
		};
	};
	const executionInfo = isModuleDetailedExecutionInfo(txDetails.detailedExecutionInfo) ? txDetails.detailedExecutionInfo : getMultisigExecutionInfo(txDetails);
	// Will only be used as a fallback whilst waiting on backend tx creation cache
	const now = Date.now();
	const timestamp = isTxQueued(txDetails.txStatus) ? isMultisigDetailedExecutionInfo(txDetails.detailedExecutionInfo) ? txDetails.detailedExecutionInfo.submittedAt : now : txDetails.executedAt ?? now;
	return {
		type: TransactionListItemType.TRANSACTION,
		transaction: {
			id: txDetails.txId,
			timestamp,
			txStatus: txDetails.txStatus,
			txInfo: txDetails.txInfo,
			executionInfo,
			safeAppInfo: txDetails?.safeAppInfo,
			txHash: txDetails?.txHash || null
		},
		conflictType: ConflictType.NONE
	};
};
export const getSafeTxHashFromTxId = (txId) => {
	if (txId.startsWith("multisig_")) {
		return txId.slice(-66);
	}
	return;
};
const getSignatures = (confirmations) => {
	return Object.entries(confirmations).filter(([, signature]) => Boolean(signature)).sort(([signerA], [signerB]) => signerA.toLowerCase().localeCompare(signerB.toLowerCase())).reduce((prev, [, signature]) => {
		return prev + signature.slice(2);
	}, "0x");
};
export const getMultiSendTxs = async (txs, chain, safeAddress, safeVersion) => {
	const readOnlySafeContract = await getReadOnlyGnosisSafeContract(chain, safeVersion);
	return txs.map((tx) => {
		if (!isMultisigDetailedExecutionInfo(tx.detailedExecutionInfo)) return;
		const args = extractTxInfo(tx);
		const sigs = getSignatures(args.signatures);
		// @ts-ignore
		const data = readOnlySafeContract.encode("execTransaction", [
			args.txParams.to,
			args.txParams.value,
			args.txParams.data,
			args.txParams.operation,
			args.txParams.safeTxGas,
			args.txParams.baseGas,
			args.txParams.gasPrice,
			args.txParams.gasToken,
			args.txParams.refundReceiver,
			sigs
		]);
		return {
			operation: OperationType.Call,
			to: safeAddress,
			value: "0",
			data
		};
	}).filter(Boolean);
};
export const getTxOptions = (params, currentChain) => {
	const txOptions = {
		gasLimit: params.gasLimit?.toString(),
		maxFeePerGas: params.maxFeePerGas?.toString(),
		maxPriorityFeePerGas: params.maxPriorityFeePerGas?.toString(),
		nonce: params.userNonce
	};
	// Some chains don't support EIP-1559 gas price params
	if (currentChain && !hasFeature(currentChain, FEATURES.EIP1559)) {
		txOptions.gasPrice = txOptions.maxFeePerGas;
		delete txOptions.maxFeePerGas;
		delete txOptions.maxPriorityFeePerGas;
	}
	return txOptions;
};
export const getQueuedTransactionCount = (txPage) => {
	if (!txPage) {
		return "0";
	}
	const queuedTxs = txPage.results.filter(isTransactionQueuedItem);
	const queuedTxsByNonce = uniqBy(queuedTxs, (item) => isMultisigExecutionInfo(item.transaction.executionInfo) ? item.transaction.executionInfo.nonce : "");
	if (txPage.next) {
		return `> ${queuedTxsByNonce.length}`;
	}
	return queuedTxsByNonce.length.toString();
};
export const getTxOrigin = (app) => {
	if (!app) return;
	const MAX_ORIGIN_LENGTH = 200;
	const { url = "", name = "" } = app;
	let origin;
	try {
		// Must include empty string to avoid including the length of `undefined`
		const maxUrlLength = MAX_ORIGIN_LENGTH - JSON.stringify({
			url: "",
			name: ""
		}).length;
		const trimmedUrl = getOriginPath(url).slice(0, maxUrlLength);
		const maxNameLength = Math.max(0, maxUrlLength - trimmedUrl.length);
		const trimmedName = name.slice(0, maxNameLength);
		origin = JSON.stringify({
			url: trimmedUrl,
			name: trimmedName
		});
	} catch (e) {
		logError(Errors._808, e);
	}
	return origin;
};
export const decodeSafeTxToBaseTransactions = (safeTx) => {
	const txs = [];
	const safeTxData = safeTx.data.data;
	if (isMultiSendCalldata(safeTxData)) {
		txs.push(...decodeMultiSendData(safeTxData));
	} else {
		txs.push({
			data: safeTxData,
			value: safeTx.data.value,
			to: safeTx.data.to
		});
	}
	return txs;
};
export const isTrustedTx = (tx) => {
	return isMultisigExecutionInfo(tx.executionInfo) || isModuleDetailedExecutionInfo(tx.executionInfo) || !isTransferTxInfo(tx.txInfo) || !isERC20Transfer(tx.txInfo.transferInfo) || Boolean(tx.txInfo.transferInfo.trusted);
};
export const isImitation = ({ txInfo }) => {
	return isTransferTxInfo(txInfo) && isERC20Transfer(txInfo.transferInfo) && Boolean(txInfo.transferInfo.imitation);
};
export const getSafeTransaction = async (safeTxHash, chainId, safeAddress) => {
	const txId = `multisig_${safeAddress}_${safeTxHash}`;
	try {
		return await getTransactionDetails(chainId, txId);
	} catch (e) {
		return undefined;
	}
};
/**
* Fetch creation transaction data from the gateway using RTK Query.
* This function can be used in non-React contexts (e.g., async functions, services).
* It dispatches the query and waits for the result.
*
* @param chainId - The chain ID where the Safe was deployed
* @param safeAddress - The Safe address
* @returns The creation transaction data
* @throws Error if the store is not initialized or if the request fails
*/
export const getCreationTransaction = async (chainId, safeAddress) => {
	const store = getStoreInstance();
	const result = await store.dispatch(cgwApi.endpoints.transactionsGetCreationTransactionV1.initiate({
		chainId,
		safeAddress
	}, { forceRefetch: true })).unwrap();
	return result;
};
