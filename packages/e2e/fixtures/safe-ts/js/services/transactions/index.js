import { cgwApi } from "../../@safe-global/store/gateway/AUTO_GENERATED/transactions.js";
import { getStoreInstance } from "../../store/index.js";
import { getModuleTransactions, getTransactionHistory } from "../../utils/transactions.js";
export const getTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
export const getTxHistory = (chainId, safeAddress, hideUntrustedTxs, hideImitationTxs, pageUrl) => {
	return getTransactionHistory(chainId, safeAddress, {
		timezone: getTimezone(),
		// Untrusted and imitation txs are filtered together in the UI
		trusted: hideUntrustedTxs,
		imitation: !hideImitationTxs
	}, pageUrl);
};
/**
* Fetch the ID of a module transaction for the given transaction hash
*/
export const getModuleTransactionId = async (chainId, safeAddress, txHash) => {
	const { results } = await getModuleTransactions(chainId, safeAddress, { transaction_hash: txHash });
	if (results.length === 0) throw new Error("module transaction not found");
	return results[0].transaction.id;
};
export const getTransactionQueue = async (chainId, safeAddress, options, pageUrl) => {
	const store = getStoreInstance();
	// If pageUrl is provided, parse cursor from it; otherwise use options.cursor directly
	const cursor = pageUrl ? new URL(pageUrl).searchParams.get("cursor") || undefined : options?.cursor;
	const queryThunk = cgwApi.endpoints.transactionsGetTransactionQueueV1.initiate({
		chainId,
		safeAddress,
		trusted: options?.trusted,
		cursor
	}, { forceRefetch: true });
	const queryAction = store.dispatch(queryThunk);
	try {
		return await queryAction.unwrap();
	} finally {
		queryAction.unsubscribe();
	}
};
