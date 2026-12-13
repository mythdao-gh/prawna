import { useMemo } from "../../../stubs/react.js";
import { useSpaceTransactionsGetTransactionQueueV1Query } from "../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { useAppSelector } from "../../../store/index.js";
import { isAuthenticated } from "../../../store/authSlice.js";
import { useHasFeature } from "../../../hooks/useChains.js";
import { FEATURES } from "../../../@safe-global/utils/utils/chains.js";
import { useCurrentSpaceId } from "../public/hooks/useCurrentSpaceId.js";
import { usePerSafePendingTransactions } from "./usePerSafePendingTransactions.js";
import { SPACE_REFRESH_OPTIONS } from "./refreshOptions.js";
import { isSpaceQueuedTransaction } from "./useSpaceQueue.js";
const NO_TRANSACTIONS = [];
// Without `count`, a page that reached the limit may hide more transactions, so the total is unknown
const toTotalCount = (count, shown, limit) => {
	if (count !== null) return Math.max(count, shown);
	return shown < limit ? shown : undefined;
};
export const useSpacePendingTransactions = (limit = 3) => {
	const spaceId = useCurrentSpaceId();
	const isUserSignedIn = useAppSelector(isAuthenticated);
	// Chain flag that rolls out the Space queue; undefined until the chains load
	const hasSpaceQueue = useHasFeature(FEATURES.SPACE_TRANSACTIONS);
	const skipSpaceQueue = hasSpaceQueue !== true || !isUserSignedIn || !spaceId;
	// The gateway cuts by nonce, so the list is still sorted by age below
	const spaceQueue = useSpaceTransactionsGetTransactionQueueV1Query({
		spaceId: spaceId ?? "",
		limit
	}, {
		skip: skipSpaceQueue,
		...SPACE_REFRESH_OPTIONS
	});
	const perSafe = usePerSafePendingTransactions(limit, hasSpaceQueue !== false);
	const page = spaceQueue.currentData;
	const transactions = useMemo(() => {
		if (!page) return NO_TRANSACTIONS;
		return Object.entries(page.results).flatMap(([safeAddress, chainItems]) => Object.entries(chainItems).flatMap(([chainId, items]) => items.filter(isSpaceQueuedTransaction).map((tx) => ({
			...tx,
			safeAddress,
			chainId
		})))).sort((a, b) => a.transaction.timestamp - b.transaction.timestamp).slice(0, limit);
	}, [page, limit]);
	if (hasSpaceQueue === false) return {
		...perSafe,
		totalCount: undefined
	};
	return {
		transactions,
		count: transactions.length,
		totalCount: page ? toTotalCount(page.count, transactions.length, limit) : undefined,
		isLoading: hasSpaceQueue === undefined || !spaceId || spaceQueue.isFetching && !page,
		error: spaceQueue.isError ? "Failed to load pending transactions" : undefined,
		refetch: () => {
			if (!skipSpaceQueue) spaceQueue.refetch();
		}
	};
};
