import { isMultisigExecutionInfo, isTransactionQueuedItem } from "../utils/transaction-guards.js";
import { useMemo } from "../stubs/react.js";
import useSafeInfo from "./useSafeInfo.js";
import { groupConflictingTxs } from "../utils/tx-list.js";
const BATCH_LIMIT = 20;
export const getBatchableTransactions = (items, nonce) => {
	const batchableTransactions = [];
	let currentNonce = nonce;
	const grouped = groupConflictingTxs(items).map((item) => {
		if (Array.isArray(item)) return item;
		if (isTransactionQueuedItem(item)) return [item];
	}).filter(Boolean);
	grouped.forEach((txs) => {
		const sorted = txs.slice().sort((a, b) => b.transaction.timestamp - a.transaction.timestamp);
		sorted.forEach((tx) => {
			if (!isMultisigExecutionInfo(tx.transaction.executionInfo)) return;
			const { nonce, confirmationsSubmitted, confirmationsRequired } = tx.transaction.executionInfo;
			if (batchableTransactions.length < BATCH_LIMIT && nonce === currentNonce && confirmationsSubmitted >= confirmationsRequired) {
				batchableTransactions.push(tx);
				currentNonce = nonce + 1;
			}
		});
	});
	return batchableTransactions;
};
const useBatchedTxs = (items) => {
	const { safe } = useSafeInfo();
	const currentNonce = safe.nonce;
	return useMemo(() => getBatchableTransactions(items, currentNonce), [currentNonce, items]);
};
export default useBatchedTxs;
