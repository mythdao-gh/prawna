import { useIsSafeProEnabled } from "../../../../hooks/useIsSafeProEnabled.js";
import { SAFE_ACCOUNTS_LIMIT } from "../../constants.js";
import { useSpaceEntitlements } from "../../hooks/billing/useSpaceEntitlements.js";
/** Under Safe Pro the limit is `undefined` until the seats meter arrives, so a failure never reads as a quota. */
export const useSpaceSafeLimit = (spaceId) => {
	const isSafePro = useIsSafeProEnabled();
	const { seats, isLoading, isError, refetch } = useSpaceEntitlements(spaceId);
	if (!isSafePro) return {
		limit: SAFE_ACCOUNTS_LIMIT,
		isLoading: false,
		isError: false,
		retry: refetch
	};
	return {
		limit: seats ? seats.quota : undefined,
		isLoading,
		isError,
		retry: refetch
	};
};
