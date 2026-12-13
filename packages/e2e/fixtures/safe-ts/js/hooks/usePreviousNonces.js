import { useMemo } from "../stubs/react.js";
import { isMultisigExecutionInfo, isTransactionQueuedItem } from "../utils/transaction-guards.js";
import uniqBy from "../stubs/lodash.js";
import useTxQueue from "./useTxQueue.js";
export const _getUniqueQueuedTxs = (page) => {
	if (!page) {
		return [];
	}
	const txs = page.results.filter(isTransactionQueuedItem).map((item) => item.transaction);
	return uniqBy(txs, (tx) => {
		return isMultisigExecutionInfo(tx.executionInfo) ? tx.executionInfo.nonce : "";
	});
};
export const getQueuedNonces = (page) => {
	return _getUniqueQueuedTxs(page).map((tx) => isMultisigExecutionInfo(tx.executionInfo) ? tx.executionInfo.nonce : undefined).filter((nonce) => nonce !== undefined);
};
const usePreviousNonces = () => {
	const { page } = useTxQueue();
	return useMemo(() => getQueuedNonces(page), [page]);
};
export default usePreviousNonces;
