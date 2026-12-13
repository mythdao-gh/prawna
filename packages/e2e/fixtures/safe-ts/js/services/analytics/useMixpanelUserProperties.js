import { useMemo } from "../../stubs/react.js";
import { useChain } from "../../hooks/useChains.js";
import useSafeInfo from "../../hooks/useSafeInfo.js";
import { useAppSelector } from "../../store/index.js";
import { selectTxHistory } from "../../store/txHistorySlice.js";
import { isTransactionListItem } from "../../utils/transaction-guards.js";
import { MixpanelUserProperty } from "./mixpanel-events.js";
import { useNetworksOfSafe } from "../../features/myAccounts/public/hooks/useNetworksOfSafe.js";
import useIsSafeOwner from "../../hooks/useIsSafeOwner.js";
/**
* Hook to get formatted user properties for Mixpanel tracking
*
* This hook collects Safe-related user properties that can be used for
* Mixpanel user attribute tracking and cohort analysis.
* Returns both regular properties and networks separately for different Mixpanel operations.
*/
export const useMixpanelUserProperties = () => {
	const { safe, safeLoaded } = useSafeInfo();
	const currentChain = useChain(safe?.chainId || "");
	const txHistory = useAppSelector(selectTxHistory);
	const allNetworks = useNetworksOfSafe(safe?.address?.value || "");
	const isOwner = useIsSafeOwner();
	return useMemo(() => {
		if (!safeLoaded || !safe || !currentChain) {
			return null;
		}
		const networks = allNetworks.length > 0 ? allNetworks : [currentChain.chainName];
		const totalTxCount = safe.nonce;
		let lastTxAt = null;
		if (txHistory.data?.results) {
			const transactions = txHistory.data.results.filter(isTransactionListItem).map((item) => item.transaction);
			if (transactions.length > 0 && transactions[0].timestamp) {
				lastTxAt = new Date(transactions[0].timestamp);
			}
		}
		const properties = {
			[MixpanelUserProperty.SAFE_ADDRESS]: safe.address.value,
			[MixpanelUserProperty.SAFE_VERSION]: safe.version || "unknown",
			[MixpanelUserProperty.NUM_SIGNERS]: safe.owners.length,
			[MixpanelUserProperty.THRESHOLD]: safe.threshold,
			[MixpanelUserProperty.TOTAL_TX_COUNT]: totalTxCount,
			[MixpanelUserProperty.LAST_TX_AT]: lastTxAt?.toISOString() || null,
			[MixpanelUserProperty.NETWORKS]: networks,
			[MixpanelUserProperty.IS_OWNER]: isOwner
		};
		return {
			properties,
			networks
		};
	}, [
		safe,
		safeLoaded,
		currentChain,
		txHistory,
		allNetworks,
		isOwner
	]);
};
