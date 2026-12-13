import { useEffect, useState } from "../../stubs/react.js";
import useAsync from "../../@safe-global/utils/hooks/useAsync.js";
import useSafeInfo from "../useSafeInfo.js";
import useEffectiveSafeParams from "../useEffectiveSafeParams.js";
import { Errors, logError } from "../../services/exceptions/index.js";
import { TxEvent, txSubscribe } from "../../services/tx/txEvents.js";
import { getTransactionQueue } from "../../services/transactions/index.js";
const useLoadTxQueue = () => {
	const { safe, safeLoaded } = useSafeInfo();
	const { effectiveAddress, effectiveChainId } = useEffectiveSafeParams();
	const { txQueuedTag, txHistoryTag } = safe;
	const [updatedTxId, setUpdatedTxId] = useState("");
	// N.B. we reload when txQueuedTag/txHistoryTag/updatedTxId changes as txQueuedTag alone is not enough
	const reloadTag = (txQueuedTag ?? "") + (txHistoryTag ?? "") + updatedTxId;
	// Re-fetch when chainId/address, or txQueueTag change
	const [data, error, loadingQueueItems] = useAsync(
		() => {
			if (!effectiveChainId || !effectiveAddress) return;
			// For undeployed safes, return empty once safe info confirms not deployed
			if (safeLoaded && !safe.deployed) return Promise.resolve({ results: [] });
			return getTransactionQueue(effectiveChainId, effectiveAddress).catch((e) => {
				logError(Errors._603, e);
				throw e;
			});
		},
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[
			effectiveChainId,
			effectiveAddress,
			reloadTag,
			safeLoaded,
			safe.deployed
		],
		false
	);
	// Track proposed and deleted txs so that we can reload the queue
	useEffect(() => {
		const unsubscribeProposed = txSubscribe(TxEvent.PROPOSED, ({ txId }) => {
			setUpdatedTxId(txId);
		});
		const unsubscribeDeleted = txSubscribe(TxEvent.DELETED, ({ safeTxHash }) => {
			setUpdatedTxId(safeTxHash);
		});
		return () => {
			unsubscribeProposed();
			unsubscribeDeleted();
		};
	}, []);
	return [
		data,
		error,
		loadingQueueItems
	];
};
export default useLoadTxQueue;
