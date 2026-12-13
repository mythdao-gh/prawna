import { useMemo } from "../../../stubs/react.js";
import { skipToken } from "../../../stubs/@reduxjs__toolkit__query.js";
import { useEntitlementsGetAllEntitlementsV1Query } from "../../../@safe-global/store/gateway/AUTO_GENERATED/entitlements.js";
import { useSpaceSafesGetAllV1Query } from "../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { useIsSafeProEnabled } from "../../../hooks/useIsSafeProEnabled.js";
import { hasSpacePlan } from "../../../utils/spaces.js";
import { SAFE_ACCOUNTS_LIMIT } from "../constants.js";
import { getSeatsMeter } from "./billing/entitlements.js";
import { useRateLimitRetry } from "./billing/useRateLimitRetry.js";
import { SPACE_REFRESH_OPTIONS } from "./refreshOptions.js";
// `currentData` is empty while a refetch with new args runs; that gap reads as loading, not as no data.
const isQueryLoading = ({ currentData, isLoading, isFetching }) => isLoading || isFetching && currentData === undefined;
/** The Safes and Safe limits of all Workspaces of the user, from one request each instead of two per Workspace. */
export const useSpacesSafeEligibility = (enabled) => {
	const isSafePro = useIsSafeProEnabled();
	const safesQuery = useSpaceSafesGetAllV1Query(enabled ? undefined : skipToken, SPACE_REFRESH_OPTIONS);
	const entitlementsQuery = useEntitlementsGetAllEntitlementsV1Query(enabled && isSafePro ? undefined : skipToken, SPACE_REFRESH_OPTIONS);
	const isRetryingSafes = useRateLimitRetry({
		error: safesQuery.error,
		refetch: safesQuery.refetch
	});
	const isRetryingEntitlements = useRateLimitRetry({
		error: entitlementsQuery.error,
		refetch: entitlementsQuery.refetch
	});
	const safesBySpace = useMemo(() => new Map(safesQuery.currentData?.map(({ spaceUuid, safes }) => [spaceUuid, safes])), [safesQuery.currentData]);
	const getLimit = (spaceId) => {
		if (!isSafePro) return SAFE_ACCOUNTS_LIMIT;
		const seats = getSeatsMeter(entitlementsQuery.currentData?.[spaceId]);
		return seats ? seats.quota : undefined;
	};
	const hasPlan = (spaceId) => hasSpacePlan(isSafePro, entitlementsQuery.currentData?.[spaceId]);
	return {
		getSafes: (spaceId) => safesBySpace.get(spaceId),
		getLimit,
		hasPlan,
		isLoading: isQueryLoading(safesQuery) || isQueryLoading(entitlementsQuery) || isRetryingSafes || isRetryingEntitlements
	};
};
