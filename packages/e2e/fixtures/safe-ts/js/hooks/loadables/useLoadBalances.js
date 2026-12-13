import { useMemo } from "../../stubs/react.js";
import { useAppSelector } from "../../store/index.js";
import { selectCurrency, selectSettings, TOKEN_LISTS } from "../../store/settingsSlice.js";
import { useCurrentChain, useHasFeature } from "../useChains.js";
import useSafeInfo from "../useSafeInfo.js";
import { POLLING_INTERVAL } from "../../config/constants.js";
import { useCounterfactualBalances } from "../../features/counterfactual/public/hooks/useCounterfactualBalances.js";
import { FEATURES } from "../../@safe-global/utils/utils/chains.js";
import { isTrustedTokenList } from "../../utils/tokenList.js";
import useTotalBalances from "../../@safe-global/utils/hooks/useTotalBalances.js";
export const useTokenListSetting = () => {
	const chain = useCurrentChain();
	const hasPortfolioFeature = useHasFeature(FEATURES.PORTFOLIO_ENDPOINT);
	const settings = useAppSelector(selectSettings);
	return useMemo(() => {
		if (hasPortfolioFeature === false) return false;
		if (settings.tokenList === TOKEN_LISTS.ALL) return false;
		return chain ? isTrustedTokenList(chain, settings.tokenList) : undefined;
	}, [
		chain,
		hasPortfolioFeature,
		settings.tokenList
	]);
};
/**
* Hook to load token balances and positions data.
*
* Thin wrapper around the shared useTotalBalances hook, providing
* web-specific values (safe info, currency, token list settings, counterfactual handling).
*
* Behavior:
* - fiatTotal: always from portfolio endpoint (Zerion) when available
* - Token list: portfolio tokens for "Default tokens", Transaction Service tokens for "All tokens"
* - tokensFiatTotal: calculated from the displayed token list
* - positions: always from portfolio endpoint when available
*/
const useLoadBalances = () => {
	const settings = useAppSelector(selectSettings);
	const hasPortfolioFeature = useHasFeature(FEATURES.PORTFOLIO_ENDPOINT) ?? false;
	const isAllTokensSelected = settings.tokenList === TOKEN_LISTS.ALL;
	const isTrustedTokenList = useTokenListSetting();
	const { safe, safeAddress } = useSafeInfo();
	const currency = useAppSelector(selectCurrency);
	const counterfactualResult = useCounterfactualBalances(safe);
	const { data, error, loading } = useTotalBalances({
		safeAddress,
		chainId: safe.chainId,
		currency,
		trusted: isTrustedTokenList,
		hasPortfolioFeature,
		isAllTokensSelected,
		isDeployed: safe.deployed,
		counterfactualResult,
		txServicePollingInterval: POLLING_INTERVAL,
		skipPollingIfUnfocused: true,
		refetchOnFocus: true
	});
	return [
		data,
		error,
		loading
	];
};
export default useLoadBalances;
