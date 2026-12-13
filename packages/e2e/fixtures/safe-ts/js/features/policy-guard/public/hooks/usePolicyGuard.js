import { useCallback, useMemo } from "../../../../stubs/react.js";
import { skipToken } from "../../../../stubs/@reduxjs__toolkit__query.js";
import { useChain } from "../../../../hooks/useChains.js";
import { useAppSelector } from "../../../../store/index.js";
import { selectRpc } from "../../../../store/settingsSlice.js";
import { isSafeEligibleForAllowlist } from "../services/allowlistAvailability.js";
import { resolvePolicyGuardState } from "../../services/resolvePolicyGuardState.js";
import { useGetGuardSlotsQuery } from "../../store/guardSlotsApi.js";
import { useGuardedSafe } from "../../hooks/useGuardedSafe.js";
import { useCappedReread } from "../../hooks/useCappedReread.js";
export const usePolicyGuard = (target) => {
	const { safe, safeAddress, safeLoaded, safeLoading, error: safeError, refetch: refetchSafe } = useGuardedSafe(target);
	const chain = useChain(safe.chainId);
	const eligibility = isSafeEligibleForAllowlist(safe, chain);
	const isUnsupported = !eligibility.eligible && eligibility.reason === "version-unsupported";
	const shouldRead = safeLoaded && eligibility.eligible;
	// Both guards come from their storage slots in one read; CGW's Safe info can still lag behind a setup
	const customRpc = useAppSelector(selectRpc)[safe.chainId];
	const readArgs = shouldRead ? {
		chainId: safe.chainId,
		safeAddress,
		txHistoryTag: safe.txHistoryTag ?? "",
		customRpc
	} : undefined;
	const guardSlotsQuery = useGetGuardSlotsQuery(readArgs ?? skipToken);
	const guardSlots = guardSlotsQuery.currentData;
	// The last error stays during a retry, and a failed re-read doesn't hide a value already read
	const readError = guardSlots ? undefined : guardSlotsQuery.error;
	const state = useMemo(() => {
		if (!safeLoaded) return;
		if (isUnsupported) return { status: "unsupported" };
		if (!guardSlots) return;
		return resolvePolicyGuardState({
			...guardSlots,
			chainId: safe.chainId
		});
	}, [
		safeLoaded,
		isUnsupported,
		guardSlots,
		safe.chainId
	]);
	// A partial result may come from an RPC node a block behind the setup transaction
	const readKey = readArgs ? `${readArgs.chainId}:${readArgs.safeAddress}:${readArgs.txHistoryTag}:${customRpc ?? ""}` : "";
	useCappedReread(!!readError || state?.status === "partial", readKey, guardSlotsQuery.refetch);
	const { refetch: refetchGuardSlots, isUninitialized: isGuardSlotsUninitialized } = guardSlotsQuery;
	const refetch = useCallback(() => {
		refetchSafe();
		if (!isGuardSlotsUninitialized) refetchGuardSlots();
	}, [
		refetchSafe,
		isGuardSlotsUninitialized,
		refetchGuardSlots
	]);
	return {
		state,
		isLoading: safeLoading || shouldRead && !guardSlots && !readError,
		isRetrying: !!readError && guardSlotsQuery.isFetching,
		error: safeError ?? readError,
		refetch
	};
};
