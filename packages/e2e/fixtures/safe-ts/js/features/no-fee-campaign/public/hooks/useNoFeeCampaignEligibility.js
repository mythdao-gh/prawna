import useSafeInfo from "../../../../hooks/useSafeInfo.js";
import useBlockedAddress from "../../../../hooks/useBlockedAddress.js";
import { useRelayGetRelaysRemainingV1Query } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/relay.js";
import { useIsNoFeeCampaignEnabled } from "./useIsNoFeeCampaignEnabled.js";
export function useNoFeeCampaignEligibility() {
	const { safe, safeAddress } = useSafeInfo();
	const blockedAddress = useBlockedAddress();
	const isFeatureEnabled = useIsNoFeeCampaignEnabled();
	const skipQuery = !safeAddress || !!blockedAddress;
	const { data, isLoading, error } = useRelayGetRelaysRemainingV1Query({
		chainId: safe.chainId,
		safeAddress
	}, {
		skip: skipQuery,
		refetchOnMountOrArgChange: true,
		refetchOnFocus: true,
		refetchOnReconnect: true
	});
	if (blockedAddress) {
		return {
			isEligible: false,
			remaining: undefined,
			limit: undefined,
			isLoading: false,
			error: undefined,
			blockedAddress
		};
	}
	// Check eligibility: must have limit > 0 AND feature must be enabled for this chain
	const isEligible = isFeatureEnabled && data !== undefined && typeof data.limit === "number" && data.limit > 0;
	return {
		isEligible,
		remaining: data?.remaining,
		limit: data?.limit,
		isLoading,
		error,
		blockedAddress
	};
}
