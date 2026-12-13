import { useMemo } from "../../../../../stubs/react.js";
import { useSpaceSafes } from "../../../public/hooks/useSpaceSafes.js";
import { useAppSelector } from "../../../../../store/index.js";
import { selectUndeployedSafes } from "../../../../counterfactual/public/store/undeployedSafesSlice.js";
import { selectCurrency } from "../../../../../store/settingsSlice.js";
import { useGetMultipleSafeOverviewsQuery } from "../../../../../store/api/gateway/index.js";
import { flattenSafes, getDeployedEntries, reconcileDeployedSafes, toSafeItems } from "../utils.js";
/**
* Fetches the Space's Safes, batches their overviews from CGW, and reconciles
* "ghost-deployed" chains — entries flagged deployed locally but absent from
* CGW's response (counterfactual for another Space member). The reconciled
* `safes` and derived `deployedEntries` feed both the table and the scan queue.
*/
const useReconciledSpaceSafes = (security) => {
	const { allSafes, isLoading: isLoadingSpacesSafes } = useSpaceSafes();
	const undeployedSafes = useAppSelector(selectUndeployedSafes);
	const currency = useAppSelector(selectCurrency);
	const rawSafes = useMemo(() => flattenSafes(allSafes, undeployedSafes), [allSafes, undeployedSafes]);
	const safeItems = useMemo(() => toSafeItems(rawSafes), [rawSafes]);
	const { data: overviews, isError: isOverviewsError } = useGetMultipleSafeOverviewsQuery({
		safes: safeItems,
		currency
	}, { skip: safeItems.length === 0 });
	// Loading while we have deployed Safes queued but no response yet. An error stops
	// the gate (fall back to optimistic rows rather than an indefinite skeleton).
	const isLoadingOverviews = safeItems.length > 0 && !overviews && !isOverviewsError;
	const { confirmedDeployedKeys, balanceMap, overviewMap } = useMemo(() => {
		if (!security || !overviews) {
			return {
				confirmedDeployedKeys: null,
				balanceMap: {},
				overviewMap: {}
			};
		}
		const confirmed = new Set();
		const { bMap, oMap } = overviews.reduce((acc, ov) => {
			if (!ov.address?.value || !ov.chainId) {
				return acc;
			}
			const key = security.scanKey(ov.address.value, ov.chainId);
			confirmed.add(key);
			acc.bMap[key] = ov.fiatTotal;
			acc.oMap[key] = {
				balanceUsd: Number(ov.fiatTotal) || 0,
				queuedTxCount: ov.queued ?? 0
			};
			return acc;
		}, {
			bMap: {},
			oMap: {}
		});
		return {
			confirmedDeployedKeys: confirmed.size > 0 ? confirmed : null,
			balanceMap: bMap,
			overviewMap: oMap
		};
	}, [overviews, security]);
	const safes = useMemo(() => security ? reconcileDeployedSafes(rawSafes, confirmedDeployedKeys, security.scanKey) : rawSafes, [
		rawSafes,
		confirmedDeployedKeys,
		security
	]);
	const deployedEntries = useMemo(() => getDeployedEntries(safes), [safes]);
	return {
		isLoadingSpacesSafes,
		isLoadingOverviews,
		safes,
		deployedEntries,
		balanceMap,
		overviewMap
	};
};
export default useReconciledSpaceSafes;
