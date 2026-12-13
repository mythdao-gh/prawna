import { useTargetedMessagingGetTargetedSafeV1Query } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/targeted-messages.js";
import useSafeInfo from "../../../../hooks/useSafeInfo.js";
import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
export function useIsOutreachSafe(outreachId, options) {
	const { safe } = useSafeInfo();
	const isSafeUnavailable = !safe.address.value;
	const shouldSkip = options?.skip || isSafeUnavailable;
	const { data, isLoading } = useTargetedMessagingGetTargetedSafeV1Query({
		outreachId,
		chainId: safe.chainId,
		safeAddress: safe.address.value
	}, { skip: shouldSkip });
	const isTargeted = data?.outreachId === outreachId && sameAddress(data.address, safe.address.value);
	// Only report loading during the initial fetch (isLoading), not during background refetches (isFetching)
	// This prevents showing skeleton indefinitely for non-targeted Safes during background refetches
	// Once the initial query completes (isLoading becomes false), we have a definitive answer
	const loading = isSafeUnavailable ? false : !options?.skip && isLoading;
	return {
		isTargeted,
		loading
	};
}
