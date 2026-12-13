import { useEffect, useMemo, useState } from "../../../../../stubs/react.js";
import { shallowEqual } from "../../../../../stubs/react-redux.js";
import { cgwApi as transactionsApi } from "../../../../../@safe-global/store/gateway/AUTO_GENERATED/transactions.js";
import { isSamePolicySafe } from "../../../../../@safe-global/views/features/spaces/components/Policies/types.js";
import { useAppSelector } from "../../../../../store/index.js";
import { PendingStatus, selectPendingTxs } from "../../../../../store/pendingTxsSlice.js";
import { isMultisigDetailedExecutionInfo } from "../../../../../utils/transaction-guards.js";
import { isSpaceQueuedTransaction, selectSpaceQueuePage, toSpaceQueue } from "../../../hooks/useSpaceQueue.js";
import { getPendingTxId } from "../utils/mapPendingPolicies.js";
import { PENDING_TX_OUTCOME_BY_STATUS } from "../utils/pendingTxOutcome.js";
const EXECUTING = [
	PendingStatus.PROCESSING,
	PendingStatus.RELAYING,
	PendingStatus.INDEXING
];
const NO_IDS = new Set();
const selectCachedTx = (state, row) => {
	const select = transactionsApi.endpoints.transactionsGetTransactionByIdV1.select({
		chainId: row.safe.chainId,
		id: getPendingTxId(row)
	});
	// RootState types the shared gateway reducer without the transactions tags; the cache entries are the same.
	return select(state).data;
};
/**
* Reads only what other parts of the app already loaded: this browser's pending transactions, any cached details of
* a queued transaction, and the Space queue that useSpaceQueuePolling polls.
*/
export const useQueuedTxSignals = (rows, spaceId) => {
	const pendingTxs = useAppSelector(selectPendingTxs);
	const cachedTxs = useAppSelector((state) => rows.map((row) => selectCachedTx(state, row)), shallowEqual);
	const queuePage = useAppSelector((state) => spaceId ? selectSpaceQueuePage(state, spaceId) : undefined);
	const queue = useMemo(() => queuePage ? toSpaceQueue(queuePage) : undefined, [queuePage]);
	const queuedTxIds = useMemo(() => queue && new Set(queue.sections.flatMap((section) => section.chains.flatMap((chain) => chain.items.filter(isSpaceQueuedTransaction).map((item) => item.transaction.id.toLowerCase())))), [queue]);
	// A transaction proposed after the last poll is missing from the queue too, so only one seen in it can leave it.
	const [seen, setSeen] = useState({
		spaceId,
		txIds: NO_IDS
	});
	useEffect(() => {
		if (!queuedTxIds) return;
		setSeen((current) => {
			const known = current.spaceId === spaceId ? current.txIds : NO_IDS;
			if (current.spaceId === spaceId && [...queuedTxIds].every((txId) => known.has(txId))) return current;
			return {
				spaceId,
				txIds: new Set([...known, ...queuedTxIds])
			};
		});
	}, [queuedTxIds, spaceId]);
	return useMemo(() => {
		const executing = new Set(Object.entries(pendingTxs).filter(([, pendingTx]) => EXECUTING.includes(pendingTx.status)).map(([txId]) => txId.toLowerCase()));
		const executed = new Set();
		const failed = new Set();
		const leftQueue = new Set();
		const confirmations = new Map();
		rows.forEach((row, index) => {
			const txId = getPendingTxId(row);
			const details = cachedTxs[index];
			const outcome = details && PENDING_TX_OUTCOME_BY_STATUS[details.txStatus];
			if (executing.has(txId.toLowerCase()) || outcome === "executed") executed.add(txId);
			if (outcome === "failed" || outcome === "replaced") failed.add(txId);
			if (details && isMultisigDetailedExecutionInfo(details.detailedExecutionInfo)) {
				confirmations.set(txId, details.detailedExecutionInfo.confirmations.length);
			}
			const isQueueKnown = !!queue && queue.isComplete && seen.spaceId === spaceId && !queue.unavailableSafes.some((safe) => isSamePolicySafe(row.safe, {
				chainId: safe.chainId,
				address: safe.safeAddress
			}));
			if (isQueueKnown && seen.txIds.has(txId.toLowerCase()) && !queuedTxIds?.has(txId.toLowerCase())) {
				leftQueue.add(txId);
			}
		});
		return {
			executed,
			failed,
			leftQueue,
			confirmations
		};
	}, [
		rows,
		cachedTxs,
		pendingTxs,
		queue,
		queuedTxIds,
		seen,
		spaceId
	]);
};
