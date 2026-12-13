import { useMemo } from "../stubs/react.js";
import { useAppSelector } from "../store/index.js";
import useAsync from "../@safe-global/utils/hooks/useAsync.js";
import { selectTxHistory } from "../store/txHistorySlice.js";
import useSafeInfo from "./useSafeInfo.js";
import { fetchFilteredTxHistory, useSupportedTxFilter } from "../utils/tx-history-filter.js";
import { getTxHistory } from "../services/transactions/index.js";
import { selectSettings } from "../store/settingsSlice.js";
import { useHasFeature } from "./useChains.js";
import { FEATURES } from "../@safe-global/utils/utils/chains.js";
const useTxHistory = (pageUrl) => {
	// The latest page of the history is always in the store
	const historyState = useAppSelector(selectTxHistory);
	const [filter] = useSupportedTxFilter();
	const { hideSuspiciousTransactions } = useAppSelector(selectSettings);
	const hasDefaultTokenlist = useHasFeature(FEATURES.DEFAULT_TOKENLIST);
	const hideUntrustedTxs = (hasDefaultTokenlist && hideSuspiciousTransactions) ?? true;
	const hideImitationTxs = hideSuspiciousTransactions ?? true;
	const { safe: { chainId }, safeAddress } = useSafeInfo();
	// If filter exists or pageUrl is passed, load a new history page from the API
	const [page, error, loading] = useAsync(() => {
		if (!(filter || pageUrl)) return;
		return filter ? fetchFilteredTxHistory(chainId, safeAddress, filter, hideUntrustedTxs, hideImitationTxs, pageUrl) : getTxHistory(chainId, safeAddress, hideUntrustedTxs, hideImitationTxs, pageUrl);
	}, [
		filter,
		pageUrl,
		chainId,
		safeAddress,
		hideUntrustedTxs,
		hideImitationTxs
	], false);
	const isFetched = filter || pageUrl;
	const dataPage = isFetched ? page : historyState.data;
	const errorMessage = isFetched ? error?.message : historyState.error;
	const isLoading = isFetched ? loading : historyState.loading;
	// Return the new page or the stored page
	return useMemo(() => ({
		page: dataPage,
		error: errorMessage,
		loading: isLoading
	}), [
		dataPage,
		errorMessage,
		isLoading
	]);
};
export default useTxHistory;
