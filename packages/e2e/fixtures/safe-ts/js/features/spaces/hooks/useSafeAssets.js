import { useCallback, useMemo } from "../../../stubs/react.js";
import { usePositionsGetPositionsV1Query } from "../../../@safe-global/store/gateway/AUTO_GENERATED/positions.js";
import { getPositionsEndpointConfig, transformAppBalancesToProtocols } from "../../../@safe-global/utils/features/positions/index.js";
import useTotalBalances from "../../../@safe-global/utils/hooks/useTotalBalances.js";
import { FEATURES, hasFeature } from "../../../@safe-global/utils/utils/chains.js";
import { selectUndeployedSafes } from "../../counterfactual/public/store/undeployedSafesSlice.js";
import useChains, { useChain } from "../../../hooks/useChains.js";
import { useAppSelector } from "../../../store/index.js";
import { selectCurrency, selectHiddenTokensPerChain, selectTokenList, TOKEN_LISTS } from "../../../store/settingsSlice.js";
import { filterHiddenTokens } from "../../../hooks/useVisibleBalances.js";
import { isTrustedTokenList } from "../../../utils/tokenList.js";
/**
* The tokens and positions of one Safe on one chain, read with the same args as the Safe's own Assets
* and Positions pages so both share the cache. Not polled: a Space can hold many Safes.
*/
const useSafeAssets = ({ chainId, address, skip = false }) => {
	const chain = useChain(chainId);
	const { loading: isLoadingChains } = useChains();
	const isUnsupported = !chain && isLoadingChains === false;
	const currency = useAppSelector(selectCurrency);
	const tokenList = useAppSelector(selectTokenList);
	const isDeployed = useAppSelector((state) => !selectUndeployedSafes(state)[chainId]?.[address]);
	const hiddenTokens = useAppSelector((state) => selectHiddenTokensPerChain(state, chainId));
	const isTrustedList = !!chain && isTrustedTokenList(chain, tokenList);
	const hasPortfolioFeature = chain ? hasFeature(chain, FEATURES.PORTFOLIO_ENDPOINT) : false;
	const { shouldUsePortfolioEndpoint, shouldUsePositionsEndpoint } = getPositionsEndpointConfig(chain ? hasFeature(chain, FEATURES.POSITIONS) : undefined, hasPortfolioFeature);
	const shouldSkip = skip || !isDeployed || isUnsupported;
	const totals = useTotalBalances({
		safeAddress: address,
		chainId,
		currency,
		trusted: chain ? isTrustedTokenList(chain, tokenList) : undefined,
		hasPortfolioFeature,
		isAllTokensSelected: tokenList === TOKEN_LISTS.ALL,
		isDeployed,
		skip: shouldSkip
	});
	const positionsQuery = usePositionsGetPositionsV1Query({
		chainId,
		safeAddress: address,
		fiatCode: currency
	}, { skip: shouldSkip || !shouldUsePositionsEndpoint });
	const balances = useMemo(() => totals.data && {
		...totals.data,
		items: filterHiddenTokens(totals.data.items, hiddenTokens)
	}, [totals.data, hiddenTokens]);
	const { refetch: refetchTotals } = totals;
	const { refetch: refetchPositions } = positionsQuery;
	const refetch = useCallback(() => {
		refetchTotals();
		if (shouldUsePositionsEndpoint) refetchPositions();
	}, [
		refetchTotals,
		refetchPositions,
		shouldUsePositionsEndpoint
	]);
	return useMemo(() => {
		const portfolioProtocols = totals.data && (transformAppBalancesToProtocols(totals.data.positions) ?? []);
		const endpointProtocols = shouldUsePositionsEndpoint ? positionsQuery.currentData : undefined;
		return {
			balances,
			isTrustedList,
			protocols: shouldUsePortfolioEndpoint ? portfolioProtocols : endpointProtocols,
			isDeployed,
			isUnsupported,
			isLoading: !shouldSkip && (totals.loading || shouldUsePositionsEndpoint && positionsQuery.isLoading),
			isFetching: totals.isFetching || positionsQuery.isFetching,
			error: totals.error,
			positionsError: shouldUsePositionsEndpoint ? positionsQuery.error : undefined,
			refetch
		};
	}, [
		totals.data,
		balances,
		isTrustedList,
		totals.loading,
		totals.error,
		totals.isFetching,
		positionsQuery.isFetching,
		positionsQuery.currentData,
		positionsQuery.isLoading,
		positionsQuery.error,
		shouldUsePortfolioEndpoint,
		shouldUsePositionsEndpoint,
		shouldSkip,
		isDeployed,
		isUnsupported,
		refetch
	]);
};
export default useSafeAssets;
