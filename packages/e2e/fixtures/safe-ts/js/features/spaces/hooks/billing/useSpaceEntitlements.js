import { skipToken } from "../../../../stubs/@reduxjs__toolkit__query.js";
import { useEntitlementsGetEntitlementsV1Query } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/entitlements.js";
import { SPACE_REFRESH_OPTIONS } from "../refreshOptions.js";
import { getSeatsMeter, getSponsoredTxsMeter, isEntitled } from "./entitlements.js";
import { useBillingSpaceId } from "./useBillingSpaceId.js";
import { useRateLimitRetry } from "./useRateLimitRetry.js";
export const useSpaceEntitlements = (spaceId) => {
	const gatedSpaceId = useBillingSpaceId(spaceId);
	const { currentData: data, isLoading, isFetching, isUninitialized, isError, error, refetch } = useEntitlementsGetEntitlementsV1Query(gatedSpaceId ? { spaceId: gatedSpaceId } : skipToken, SPACE_REFRESH_OPTIONS);
	const isRetrying = useRateLimitRetry({
		error,
		refetch
	});
	return {
		plan: data?.plan ?? null,
		seats: getSeatsMeter(data),
		sponsoredTxs: getSponsoredTxsMeter(data),
		isEntitled: (feature) => isEntitled(data, feature),
		// `currentData` is empty while another Workspace's result is on its way; that gap reads as loading, not as no plan.
		isLoading: isLoading || isFetching && data === undefined || isRetrying,
		isUninitialized,
		isError: isError && !isRetrying,
		refetch
	};
};
