import { useMemo } from "../../../../stubs/react.js";
import { selectUndeployedSafes } from "../../../../features/counterfactual/public/store/undeployedSafesSlice.js";
import useChains from "../../../../hooks/useChains.js";
import { useSafeDisplayName } from "../../../../hooks/useSafeDisplayName.js";
import useWallet from "../../../../hooks/wallets/useWallet.js";
import { useAppSelector } from "../../../../store/index.js";
import { useGetMultipleSafeOverviewsQuery } from "../../../../store/api/gateway/index.js";
import { selectCurrency } from "../../../../store/settingsSlice.js";
import { buildSingleChainItem, useResolveBalance } from "./useSpaceSafeSelectorItems.js";
// Threshold and owners come from the overview (`isCurrentSafe` is false below), not the URL Safe
const NO_URL_SAFE = { threshold: 0 };
/** The Safe bar item for a Workspace tx flow's Safe, built like the selector's own items. */
export function useLockedSafeBarItem({ chainId, safeAddress }) {
	const { configs: chainConfigs } = useChains();
	const currency = useAppSelector(selectCurrency);
	const undeployedSafes = useAppSelector(selectUndeployedSafes);
	const { address: walletAddress } = useWallet() || {};
	const name = useSafeDisplayName(safeAddress, chainId);
	const safes = useMemo(() => [{
		chainId,
		address: safeAddress,
		isReadOnly: false,
		isPinned: false,
		lastVisited: 0,
		name
	}], [
		chainId,
		safeAddress,
		name
	]);
	const { data: overviews, isLoading: overviewsLoading } = useGetMultipleSafeOverviewsQuery({
		safes,
		currency,
		walletAddress
	});
	const resolveBalance = useResolveBalance(safes, overviewsLoading);
	return useMemo(() => {
		const item = buildSingleChainItem(safes[0], false, overviews, resolveBalance, NO_URL_SAFE, chainConfigs, undeployedSafes, walletAddress);
		return {
			item,
			chain: item.chains[0]
		};
	}, [
		safes,
		overviews,
		resolveBalance,
		chainConfigs,
		undeployedSafes,
		walletAddress
	]);
}
