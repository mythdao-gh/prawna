import { useMemo } from "../../../stubs/react.js";
import { useMessagesGetMessagesBySafeV1Query } from "../../../@safe-global/store/gateway/AUTO_GENERATED/messages.js";
import useChainId from "../../../hooks/useChainId.js";
import useSafeAddress from "../../../hooks/useSafeAddress.js";
import { useNestedSafeOwners } from "../../../hooks/useNestedSafeOwners.js";
import useProposers from "../../../hooks/useProposers.js";
import { parseMessageToDelegation } from "../utils/delegationParsing.js";
import { keepLatestPerDelegate, filterActedUponDelegations } from "../utils/delegationFilters.js";
import { DELEGATION_POLLING_INTERVAL_MS } from "../public/constants.js";
/**
* Fetches pending delegation messages from the parent Safe and filters for the current nested Safe.
* Returns parsed PendingDelegation objects with derived status.
* Uses RTK Query's built-in polling with a fixed 5 second interval.
*/
export function usePendingDelegations() {
	const chainId = useChainId();
	const safeAddress = useSafeAddress();
	const nestedSafeOwners = useNestedSafeOwners();
	const parentSafeAddress = nestedSafeOwners?.[0];
	const proposers = useProposers();
	const { data: messagesPage, isLoading, refetch } = useMessagesGetMessagesBySafeV1Query({
		chainId,
		safeAddress: parentSafeAddress || ""
	}, {
		skip: !parentSafeAddress,
		pollingInterval: DELEGATION_POLLING_INTERVAL_MS
	});
	const currentDelegates = useMemo(() => new Set((proposers.data?.results ?? []).map((p) => p.delegate.toLowerCase())), [proposers.data?.results]);
	const pendingDelegations = useMemo(() => {
		if (!messagesPage?.results || !parentSafeAddress) return [];
		const allDelegations = messagesPage.results.filter((item) => item.type === "MESSAGE").map((message) => parseMessageToDelegation(message, safeAddress, parentSafeAddress)).filter((d) => d !== null);
		const latestByDelegate = keepLatestPerDelegate(allDelegations);
		return filterActedUponDelegations(latestByDelegate, currentDelegates);
	}, [
		messagesPage,
		parentSafeAddress,
		safeAddress,
		currentDelegates
	]);
	return {
		pendingDelegations,
		isLoading,
		refetch
	};
}
