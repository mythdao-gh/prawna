import { useMemo } from "../../stubs/react.js";
import { useBalancesGetBalancesV1Query } from "../../@safe-global/store/gateway/AUTO_GENERATED/balances.js";
import { useAppSelector } from "../../store/index.js";
import { selectCurrency } from "../../store/settingsSlice.js";
import useSafeInfo from "../useSafeInfo.js";
import { POLLING_INTERVAL } from "../../config/constants.js";
import { useCounterfactualBalances } from "../../features/counterfactual/public/hooks/useCounterfactualBalances.js";
import { createPortfolioBalances } from "../../@safe-global/utils/hooks/portfolioBalances.js";
import { useTokenListSetting } from "./useLoadBalances.js";
/**
* Hook to load balances using the Transaction Service endpoint with trusted tokenlist.
* Always uses the Transaction Service endpoint regardless of portfolio endpoint status or user settings.
* Used specifically for the send flow to ensure consistent token availability.
*/
export const useTrustedTokenBalances = () => {
	const currency = useAppSelector(selectCurrency);
	const isTrustedTokenList = useTokenListSetting();
	const { safe, safeAddress } = useSafeInfo();
	const isReady = safeAddress && safe.deployed && isTrustedTokenList !== undefined;
	const isCounterfactual = !safe.deployed;
	const { currentData: txServiceBalances, isLoading: txServiceLoading, error: txServiceError } = useBalancesGetBalancesV1Query({
		chainId: safe.chainId,
		safeAddress,
		fiatCode: currency,
		trusted: isTrustedTokenList
	}, {
		skip: !isReady,
		pollingInterval: POLLING_INTERVAL,
		skipPollingIfUnfocused: true,
		refetchOnFocus: true
	});
	const [cfData, cfError, cfLoading] = useCounterfactualBalances(safe);
	return useMemo(() => {
		if (isCounterfactual && cfData) {
			return [
				createPortfolioBalances(cfData),
				cfError,
				cfLoading
			];
		}
		if (txServiceBalances) {
			const error = txServiceError ? new Error(String(txServiceError)) : undefined;
			return [
				createPortfolioBalances(txServiceBalances),
				error,
				txServiceLoading
			];
		}
		const error = txServiceError ? new Error(String(txServiceError)) : undefined;
		return [
			undefined,
			error,
			true
		];
	}, [
		isCounterfactual,
		cfData,
		cfError,
		cfLoading,
		txServiceBalances,
		txServiceError,
		txServiceLoading
	]);
};
