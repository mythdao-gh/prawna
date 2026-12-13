import { useMemo } from "../../../../stubs/react.js";
import { useRouter } from "../../../../stubs/next.js";
import { selectUndeployedSafes } from "../../../counterfactual/public/store/undeployedSafesSlice.js";
import { getSafeSetups, getSharedSetup, hasMultiChainAddNetworkFeature } from "../../../multichain/public/utils/utils.js";
import { isPredictedSafeProps } from "../../../counterfactual/public/utils/typeGuards.js";
import { AppRoutes } from "../../../../config/routes.js";
import { useAppSelector } from "../../../../store/index.js";
import useSafeAddress from "../../../../hooks/useSafeAddress.js";
import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
import { getComparator } from "../../../../hooks/safes/comparators.js";
import { useGetMultipleSafeOverviewsQuery } from "../../../../store/api/gateway/index.js";
import useWallet from "../../../../hooks/wallets/useWallet.js";
import { selectCurrency } from "../../../../store/settingsSlice.js";
import useChains from "../../../../hooks/useChains.js";
import { selectOrderByPreference } from "../../../../store/orderByPreferenceSlice.js";
import { useIsSpaceRoute } from "../../../../hooks/useIsSpaceRoute.js";
export function useMultiAccountItemData(multiSafeAccountItem) {
	const { address, safes, isPinned, name } = multiSafeAccountItem;
	const router = useRouter();
	const isWelcomePage = router.pathname === AppRoutes.welcome.accounts;
	const isSpaceRoute = useIsSpaceRoute();
	const safeAddress = useSafeAddress();
	const isCurrentSafe = sameAddress(safeAddress, address);
	const { orderBy } = useAppSelector(selectOrderByPreference);
	const sortComparator = useMemo(() => getComparator(orderBy), [orderBy]);
	const sortedSafes = useMemo(() => [...safes].sort(sortComparator), [safes, sortComparator]);
	const undeployedSafes = useAppSelector(selectUndeployedSafes);
	const deployedSafes = useMemo(() => sortedSafes.filter((safe) => !undeployedSafes[safe.chainId]?.[safe.address]), [sortedSafes, undeployedSafes]);
	const isFullyUndeployed = useMemo(() => sortedSafes.length > 0 && deployedSafes.length === 0, [sortedSafes, deployedSafes]);
	const isActivating = useMemo(() => isFullyUndeployed && sortedSafes.some((safe) => {
		const record = undeployedSafes[safe.chainId]?.[safe.address];
		return record ? record.status.status !== "AWAITING_EXECUTION" : false;
	}), [
		isFullyUndeployed,
		sortedSafes,
		undeployedSafes
	]);
	const currency = useAppSelector(selectCurrency);
	const { address: walletAddress } = useWallet() || {};
	const { data: safeOverviews } = useGetMultipleSafeOverviewsQuery({
		currency,
		walletAddress,
		safes: deployedSafes
	});
	const safeSetups = useMemo(() => getSafeSetups(sortedSafes, safeOverviews ?? [], undeployedSafes), [
		safeOverviews,
		sortedSafes,
		undeployedSafes
	]);
	const sharedSetup = useMemo(() => getSharedSetup(safeSetups), [safeSetups]);
	const totalFiatValue = useMemo(() => safeOverviews?.reduce((sum, overview) => sum + Number(overview.fiatTotal), 0), [safeOverviews]);
	const { configs: chains } = useChains();
	const hasReplayableSafe = useMemo(() => {
		return sortedSafes.some((safeItem) => {
			const undeployedSafe = undeployedSafes[safeItem.chainId]?.[safeItem.address];
			const chain = chains.find((chain) => chain.chainId === safeItem.chainId);
			const addNetworkFeatureEnabled = hasMultiChainAddNetworkFeature(chain);
			return (!undeployedSafe || !isPredictedSafeProps(undeployedSafe.props)) && addNetworkFeatureEnabled;
		});
	}, [
		chains,
		sortedSafes,
		undeployedSafes
	]);
	const isReadOnly = useMemo(() => sortedSafes.every((safe) => safe.isReadOnly), [sortedSafes]);
	const deployedChainIds = useMemo(() => sortedSafes.map((safe) => safe.chainId), [sortedSafes]);
	return {
		address,
		name,
		sortedSafes,
		safeOverviews,
		sharedSetup,
		totalFiatValue,
		hasReplayableSafe,
		isPinned,
		isCurrentSafe,
		isReadOnly,
		isWelcomePage,
		deployedChainIds,
		isSpaceRoute,
		isFullyUndeployed,
		isActivating
	};
}
