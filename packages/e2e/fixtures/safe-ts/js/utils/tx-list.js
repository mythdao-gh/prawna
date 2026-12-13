import { TransactionInfoType } from "../@safe-global/store/gateway/types.js";
import { isConflictHeaderQueuedItem, isLabelListItem, isNoneConflictType, isTransactionListItem, isTransactionQueuedItem } from "./transaction-guards.js";
import { sameAddress } from "../@safe-global/utils/utils/addresses.js";
export function groupTxs(list) {
	// Runtime check: queue items have conflict headers, label items, or queue transaction items
	const isQueue = list.some((it) => isConflictHeaderQueuedItem(it) || isLabelListItem(it) || isTransactionQueuedItem(it));
	// Apply conflict grouping only for queue
	if (isQueue) {
		const queueList = list;
		const grouped = groupConflictingTxs(queueList);
		return groupBulkTxs(grouped);
	}
	// For history, just apply bulk grouping
	return groupBulkTxs(list);
}
/**
* Group txs by conflict header
*/
export const groupConflictingTxs = (list) => {
	return list.reduce((resultItems, item) => {
		if (isConflictHeaderQueuedItem(item)) {
			return resultItems.concat([[]]);
		}
		const prevItem = resultItems[resultItems.length - 1];
		if (Array.isArray(prevItem) && isTransactionQueuedItem(item) && !isNoneConflictType(item)) {
			prevItem.push(item);
			return resultItems;
		}
		return resultItems.concat(item);
	}, []).map((item) => {
		if (Array.isArray(item)) {
			return item.sort((a, b) => b.transaction.timestamp - a.transaction.timestamp);
		}
		return item;
	});
};
/**
* Group txs by tx hash
*/
const groupBulkTxs = (list) => {
	return list.reduce((resultItems, item) => {
		if (Array.isArray(item) || !isTransactionListItem(item)) {
			return resultItems.concat([item]);
		}
		const currentTxHash = item.transaction.txHash;
		const prevItem = resultItems[resultItems.length - 1];
		if (!Array.isArray(prevItem)) return resultItems.concat([[item]]);
		const prevTxHash = prevItem[0].transaction.txHash;
		if (currentTxHash && currentTxHash === prevTxHash) {
			prevItem.push(item);
			return resultItems;
		}
		return resultItems.concat([[item]]);
	}, []).map((item) => Array.isArray(item) && item.length === 1 ? item[0] : item);
};
export function _getRecoveryCancellations(moduleAddress, transactions) {
	const CANCELLATION_TX_METHOD_NAME = "setTxNonce";
	return transactions.filter(({ transaction }) => {
		const { txInfo } = transaction;
		return txInfo.type === TransactionInfoType.CUSTOM && sameAddress(txInfo.to.value, moduleAddress) && txInfo.methodName === CANCELLATION_TX_METHOD_NAME;
	});
}
export function groupRecoveryTransactions(queue, recoveryQueue) {
	const transactions = queue.filter(isTransactionQueuedItem);
	return recoveryQueue.reduce((acc, item) => {
		const cancellations = _getRecoveryCancellations(item.address, transactions);
		if (cancellations.length === 0) {
			acc.push(item);
		} else {
			acc.push([item, ...cancellations]);
		}
		return acc;
	}, []);
}
export const getLatestTransactions = (list = []) => {
	return groupConflictingTxs(list).map((group) => Array.isArray(group) ? group[0] : group).filter(isTransactionQueuedItem);
};
export const isSamePage = (pageA, pageB) => {
	return pageA.count === pageB.count && pageA.next === pageB.next;
};
