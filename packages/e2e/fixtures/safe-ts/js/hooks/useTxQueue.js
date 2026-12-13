import { useMemo } from "../stubs/react.js";
import { skipToken } from "../stubs/@reduxjs__toolkit__query.js";
import { useTransactionsGetTransactionQueueV1Query } from "../@safe-global/store/gateway/AUTO_GENERATED/transactions.js";
import { useAppSelector } from "../store/index.js";
import useAsync from "../@safe-global/utils/hooks/useAsync.js";
import { POLLING_INTERVAL } from "../config/constants.js";
import { useSafeScopeContext } from "../@safe-global/views/components/tx-flow/safe-scope/context.js";
import { selectTxQueue, selectQueuedTransactionsByNonce, filterQueuedTransactionsByNonce } from "../store/txQueueSlice.js";
import useSafeInfo from "./useSafeInfo.js";
import { isTransactionQueuedItem } from "../utils/transaction-guards.js";
import { useRecoveryQueue } from "../features/recovery/public/hooks/useRecoveryQueue.js";
import { getTransactionQueue } from "../services/transactions/index.js";
import { getRtkQueryErrorMessage } from "../utils/rtkQuery.js";
// The Redux queue belongs to the route's Safe, so a Space-level flow fetches its scoped Safe's first page instead.
const useScopedTxQueue = () => {
	const scopeContext = useSafeScopeContext();
	const scope = scopeContext?.scope;
	// Picking fields keeps every nonce option from re-rendering on each poll's isFetching flip
	const { currentData, error, isLoading } = useTransactionsGetTransactionQueueV1Query(scope ? {
		chainId: scope.chainId,
		safeAddress: scope.safeAddress
	} : skipToken, {
		pollingInterval: POLLING_INTERVAL,
		selectFromResult: ({ currentData, error, isLoading }) => ({
			currentData,
			error,
			isLoading
		})
	});
	return {
		isScoped: scopeContext !== undefined,
		page: currentData,
		error: error ? getRtkQueryErrorMessage(error) : undefined,
		loading: isLoading
	};
};
const useTxQueue = (pageUrl) => {
	const { safe, safeAddress, safeLoaded } = useSafeInfo();
	const { chainId } = safe;
	// If pageUrl is passed, load a new queue page from the API
	const [page, error, loading] = useAsync(() => {
		if (!pageUrl || !safeLoaded) return;
		return getTransactionQueue(chainId, safeAddress, undefined, pageUrl);
	}, [
		chainId,
		safeAddress,
		safeLoaded,
		pageUrl
	]);
	// The latest page of the queue is always in the store
	const queueState = useAppSelector(selectTxQueue);
	const scopedQueue = useScopedTxQueue();
	if (pageUrl) {
		return {
			page,
			error: error?.message,
			loading
		};
	}
	if (scopedQueue.isScoped) {
		return {
			page: scopedQueue.page,
			error: scopedQueue.error,
			loading: scopedQueue.loading
		};
	}
	return {
		page: queueState.data,
		error: queueState.error,
		loading: queueState.loading
	};
};
// Get the size of the queue as a string with an optional '+' if there are more pages
export const useQueuedTxsLength = () => {
	const queue = useAppSelector(selectTxQueue);
	const { length } = (queue.data?.results)?.filter(isTransactionQueuedItem) ?? [];
	const recoveryQueueSize = useRecoveryQueue().length;
	const totalSize = length + recoveryQueueSize;
	if (totalSize === 0) return "";
	const hasNextPage = queue.data?.next != null;
	return `${totalSize}${hasNextPage ? "+" : ""}`;
};
export const useQueuedTxByNonce = (nonce) => {
	const storedTxs = useAppSelector((state) => selectQueuedTransactionsByNonce(state, nonce));
	const { isScoped, page } = useScopedTxQueue();
	const scopedTxs = useMemo(() => filterQueuedTransactionsByNonce(page, nonce), [page, nonce]);
	return isScoped ? scopedTxs : storedTxs;
};
export default useTxQueue;
