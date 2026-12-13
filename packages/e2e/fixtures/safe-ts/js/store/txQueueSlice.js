import { createSelector } from "../stubs/@reduxjs__toolkit.js";
import { makeLoadableSlice } from "./common.js";
import { isMultisigExecutionInfo, isTransactionQueuedItem } from "../utils/transaction-guards.js";
import { PendingStatus, selectPendingTxs } from "./pendingTxsSlice.js";
import { sameAddress } from "../@safe-global/utils/utils/addresses.js";
import { txDispatch, TxEvent } from "../services/tx/txEvents.js";
const SIGNING_STATES = [PendingStatus.SIGNING, PendingStatus.NESTED_SIGNING];
const { slice, selector } = makeLoadableSlice("txQueue", undefined);
export const txQueueSlice = slice;
export const selectTxQueue = selector;
export const selectQueuedTransactions = createSelector(selectTxQueue, (txQueue) => {
	return txQueue.data?.results?.filter(isTransactionQueuedItem);
});
export const filterQueuedTransactionsByNonce = (page, nonce) => {
	return (page?.results.filter(isTransactionQueuedItem) || []).filter((item) => {
		return isMultisigExecutionInfo(item.transaction.executionInfo) && item.transaction.executionInfo.nonce === nonce;
	});
};
export const selectQueuedTransactionsByNonce = createSelector((state) => selectTxQueue(state).data, (_, nonce) => nonce, filterQueuedTransactionsByNonce);
export const txQueueListener = (listenerMiddleware) => {
	listenerMiddleware.startListening({
		actionCreator: txQueueSlice.actions.set,
		effect: (action, listenerApi) => {
			if (!action.payload.data) {
				return;
			}
			const pendingTxs = selectPendingTxs(listenerApi.getState());
			for (const result of action.payload.data.results) {
				if (!isTransactionQueuedItem(result)) {
					continue;
				}
				const txId = result.transaction.id;
				const pendingTx = pendingTxs[txId];
				if (!pendingTx || !SIGNING_STATES.includes(pendingTx.status) || !("signerAddress" in pendingTx)) {
					continue;
				}
				// The transaction is waiting for a signature of awaitingSigner
				if (isMultisigExecutionInfo(result.transaction.executionInfo) && !result.transaction.executionInfo.missingSigners?.some((address) => sameAddress(address.value, pendingTx.signerAddress))) {
					txDispatch(TxEvent.SIGNATURE_INDEXED, { txId });
				}
			}
		}
	});
};
