import useAsync from "../../@safe-global/utils/hooks/useAsync.js";
import { Errors, logError } from "../../services/exceptions/index.js";
import useSafeInfo from "../useSafeInfo.js";
import useEffectiveSafeParams from "../useEffectiveSafeParams.js";
import { getTxHistory } from "../../services/transactions/index.js";
import { useAppSelector } from "../../store/index.js";
import { selectSettings } from "../../store/settingsSlice.js";
import { useHasFeature } from "../useChains.js";
import { FEATURES } from "../../@safe-global/utils/utils/chains.js";
const useLoadTxHistory = () => {
	const { safe, safeLoaded } = useSafeInfo();
	const { effectiveAddress, effectiveChainId } = useEffectiveSafeParams();
	const { txHistoryTag } = safe;
	const { hideSuspiciousTransactions } = useAppSelector(selectSettings);
	const hasDefaultTokenlist = useHasFeature(FEATURES.DEFAULT_TOKENLIST);
	const hideUntrustedTxs = (hasDefaultTokenlist && hideSuspiciousTransactions) ?? true;
	const hideImitationTxs = hideSuspiciousTransactions ?? true;
	// Re-fetch when chainId, address, hideSuspiciousTransactions, or txHistoryTag changes
	const [data, error, loading] = useAsync(
		() => {
			if (!effectiveChainId || !effectiveAddress) return;
			// For undeployed safes, return empty once safe info confirms not deployed
			if (safeLoaded && !safe.deployed) return Promise.resolve({ results: [] });
			return getTxHistory(effectiveChainId, effectiveAddress, hideUntrustedTxs, hideImitationTxs).catch((e) => {
				logError(Errors._602, e);
				throw e;
			});
		},
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[
			effectiveChainId,
			effectiveAddress,
			hideSuspiciousTransactions,
			hasDefaultTokenlist,
			txHistoryTag,
			safeLoaded,
			safe.deployed
		],
		false
	);
	return [
		data,
		error,
		loading
	];
};
export default useLoadTxHistory;
