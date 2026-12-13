import { useMemo } from "../../../stubs/react.js";
import { useAppSelector } from "../../../store/index.js";
import { useGetMultipleSafeOverviewsQuery } from "../../../store/api/gateway/index.js";
import { selectCurrency } from "../../../store/settingsSlice.js";
import { flattenSafeItems } from "../../../hooks/safes/useAllSafesGrouped.js";
import { useSpaceSafes } from "../public/hooks/useSpaceSafes.js";
export const useSpaceSafesWithQueue = () => {
	const { allSafes, isLoading: isLoadingSafes } = useSpaceSafes();
	const currency = useAppSelector(selectCurrency);
	// Same args as AggregatedBalance so both subscribe to the same cache entry —
	// the dashboard then only fetches overviews once.
	const safeItems = useMemo(() => flattenSafeItems(allSafes), [allSafes]);
	const { data: overviews, isLoading: isLoadingOverviews } = useGetMultipleSafeOverviewsQuery({
		safes: safeItems,
		currency
	});
	const safesWithQueue = useMemo(() => {
		if (!overviews) return [];
		return overviews.reduce((result, overview) => {
			if (overview.queued > 0) {
				result.push({
					chainId: overview.chainId,
					address: overview.address.value
				});
			}
			return result;
		}, []);
	}, [overviews]);
	return {
		safesWithQueue,
		isLoading: isLoadingSafes || isLoadingOverviews
	};
};
