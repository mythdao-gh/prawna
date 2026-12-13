import { isMultisigExecutionInfo } from "../../../utils/transaction-guards.js";
import { isExecutable, isSignableBy } from "../../../utils/transaction-guards.js";
export function getTxStatus(tx) {
	if (!isMultisigExecutionInfo(tx.transaction.executionInfo)) return "";
	const { confirmationsSubmitted, confirmationsRequired } = tx.transaction.executionInfo;
	if (confirmationsSubmitted >= confirmationsRequired) {
		return "Execution needed";
	}
	const missing = confirmationsRequired - confirmationsSubmitted;
	return `${missing} signature${missing > 1 ? "s" : ""} needed`;
}
export function formatTxDate(timestamp) {
	return new Date(timestamp).toLocaleDateString("en-US", {
		month: "short",
		day: "numeric"
	});
}
export function getActionableTransactions(txs, safe, walletAddress) {
	if (!walletAddress) {
		return txs;
	}
	return txs.filter((tx) => {
		return isSignableBy(tx.transaction, walletAddress) || isExecutable(tx.transaction, walletAddress, safe);
	});
}
export function _getTransactionsToDisplay({ recoveryQueue, queue, walletAddress, safe, maxTxs = 3 }) {
	if (recoveryQueue.length >= maxTxs) {
		return [recoveryQueue.slice(0, maxTxs), []];
	}
	const actionableQueue = getActionableTransactions(queue, safe, walletAddress);
	const _queue = actionableQueue.length > 0 ? actionableQueue : queue;
	const queueToDisplay = _queue.slice(0, maxTxs - recoveryQueue.length);
	return [recoveryQueue, queueToDisplay];
}
