import useChainId from "../../../hooks/useChainId.js";
import useSafeInfo from "../../../hooks/useSafeInfo.js";
import { useAppSelector } from "../../../store/index.js";
import { selectCurrency } from "../../../store/settingsSlice.js";
import { usePositionsGetPositionsV1Query } from "../../../@safe-global/store/gateway/AUTO_GENERATED/positions.js";
import useIsPositionsFeatureEnabled from "../public/hooks/useIsPositionsFeatureEnabled.js";
import { useMemo } from "../../../stubs/react.js";
import { FEATURES } from "../../../@safe-global/utils/utils/chains.js";
import { useHasFeature } from "../../../hooks/useChains.js";
import useBalances from "../../../hooks/useBalances.js";
import { transformAppBalancesToProtocols, getPositionsEndpointConfig } from "../../../@safe-global/utils/features/positions/index.js";
const POLLING_INTERVAL = 3e5;
/**
* Hook to load positions data.
* Uses portfolio endpoint when enabled, otherwise falls back to positions endpoint.
*/
const usePositions = () => {
	const chainId = useChainId();
	const { safeAddress } = useSafeInfo();
	const currency = useAppSelector(selectCurrency);
	const isPositionsEnabled = useIsPositionsFeatureEnabled();
	const isPortfolioEndpointEnabled = useHasFeature(FEATURES.PORTFOLIO_ENDPOINT);
	const { shouldUsePortfolioEndpoint, shouldUsePositionsEndpoint: shouldUsePositionEndpoint } = getPositionsEndpointConfig(isPositionsEnabled, isPortfolioEndpointEnabled);
	const { currentData: positionsData, error: positionsError, isLoading: positionsLoading } = usePositionsGetPositionsV1Query({
		chainId,
		safeAddress,
		fiatCode: currency
	}, {
		skip: !shouldUsePositionEndpoint || !safeAddress || !chainId || !currency,
		pollingInterval: POLLING_INTERVAL,
		skipPollingIfUnfocused: true,
		refetchOnFocus: true
	});
	const { balances, error: balancesError, loading: balancesLoading } = useBalances();
	return useMemo(() => ({
		data: shouldUsePortfolioEndpoint ? transformAppBalancesToProtocols(balances?.positions) : positionsData,
		error: shouldUsePortfolioEndpoint ? balancesError : positionsError,
		isLoading: shouldUsePortfolioEndpoint ? balancesLoading : positionsLoading
	}), [
		shouldUsePortfolioEndpoint,
		balances?.positions,
		positionsData,
		balancesError,
		positionsError,
		balancesLoading,
		positionsLoading
	]);
};
export default usePositions;
