import { skipToken } from "../../../../../stubs/@reduxjs__toolkit__query.js";
import { useGetSafeOverviewQuery } from "../../../../../store/api/gateway/index.js";
import { getAllowlistStatus } from "../utils/allowlistStatus.js";
import { usePoliciesClock } from "./usePoliciesClock.js";
/** The status the table and the allowlist panel both show for a row: one function, one clock, one threshold source. */
export const useAllowlistStatus = (policy) => {
	const now = usePoliciesClock();
	// A guard removal that no transaction holds yet reads its signature count from the Safe's threshold.
	const isAwaitingGuardRemoval = policy.status === "active" && !!policy.awaitingGuardRemoval;
	const { currentData: overview } = useGetSafeOverviewQuery(isAwaitingGuardRemoval ? {
		chainId: policy.safe.chainId,
		safeAddress: policy.safe.address
	} : skipToken);
	return getAllowlistStatus(policy, now, overview?.threshold);
};
