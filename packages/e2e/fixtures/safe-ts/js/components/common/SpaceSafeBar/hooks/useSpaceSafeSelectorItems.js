import { useMemo, useCallback } from "../../../../stubs/react.js";
import { useRouter } from "../../../../stubs/next.js";
import { useCurrentSpaceId } from "../../../../features/spaces/public/hooks/useCurrentSpaceId.js";
import { isMultiChainSafeItem } from "../../../../hooks/safes/isMultiChainSafeItem.js";
import { flattenSafeItems } from "../../../../hooks/safes/useAllSafesGrouped.js";
import useSafeInfo from "../../../../hooks/useSafeInfo.js";
import useChainId from "../../../../hooks/useChainId.js";
import useChains from "../../../../hooks/useChains.js";
import { useSafeAddressFromUrl } from "../../../../hooks/useSafeAddressFromUrl.js";
import { useGetMultipleSafeOverviewsQuery } from "../../../../store/api/gateway/index.js";
import { useAppSelector } from "../../../../store/index.js";
import { selectCurrency } from "../../../../store/settingsSlice.js";
import { selectUndeployedSafes } from "../../../../features/counterfactual/public/store/undeployedSafesSlice.js";
import { PendingSafeStatus } from "../../../../features/counterfactual/public/types.js";
import useWallet from "../../../../hooks/wallets/useWallet.js";
import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
import { getOwnerAwaitingConfirmations } from "../../../../utils/transaction-guards.js";
import { skipToken } from "../../../../stubs/@reduxjs__toolkit__query.js";
import { AppRoutes } from "../../../../config/routes.js";
import { trackEvent } from "../../../../services/analytics/index.js";
import { SPACE_EVENTS } from "../../../../services/analytics/events/spaces.js";
import { MixpanelEventParams } from "../../../../services/analytics/mixpanel-events.js";
import usePortfolioSummaries from "../../../../features/portfolio/public/hooks/usePortfolioSummaries.js";
import { useSafeBarSafes } from "./useSafeBarSafes.js";
import { withSpaceId } from "../../../../hooks/useUrlSpaceId.js";
const toChainInfo = (chainId, chain) => ({
	chainId,
	chainName: chain?.chainName ?? chainId,
	chainLogoUri: chain?.chainLogoUri ?? null,
	shortName: chain?.shortName ?? chainId
});
const resolveThresholdAndOwners = (isCurrentSafe, safe, overview) => ({
	threshold: isCurrentSafe ? safe.threshold : overview?.threshold ?? 0,
	owners: isCurrentSafe ? safe.owners?.length ?? 0 : overview?.owners.length ?? 0
});
// Read-only is derived from the overview's owners (this surface fetches overviews for every listed
// safe anyway), so the bar never enumerates owned safes via the captcha-protected owners endpoint.
// No wallet → read-only; no overview (counterfactual safes) → the item's own flag, which is correct
// for CF safes even without the enumeration.
const deriveIsReadOnly = (overview, walletAddress, fallback) => {
	if (!walletAddress) return true;
	if (!overview) return fallback;
	return !overview.owners.some((owner) => sameAddress(owner.value, walletAddress));
};
const mapChainIds = (chainConfigs, chainIds) => chainIds.map((id) => toChainInfo(id, chainConfigs.find((c) => c.chainId === id)));
const mapMultiChainItemChains = (chainConfigs, chainIds, item, overviews, resolveBalance, undeployedSafes, walletAddress) => chainIds.map((id) => {
	const overview = overviews?.find((o) => sameAddress(o.address.value, item.address) && o.chainId === id);
	const perChainSafe = item.safes.find((s) => s.chainId === id);
	const undeployed = undeployedSafes[id]?.[item.address];
	const { balance, isLoading } = resolveBalance(id, item.address, overview);
	return {
		...toChainInfo(id, chainConfigs.find((c) => c.chainId === id)),
		threshold: overview?.threshold,
		owners: overview?.owners.length,
		balance,
		isLoading,
		queued: overview?.queued,
		awaitingConfirmation: getOwnerAwaitingConfirmations(overview, walletAddress) || undefined,
		isReadOnly: deriveIsReadOnly(overview, walletAddress, perChainSafe?.isReadOnly ?? false),
		isUndeployed: Boolean(undeployed),
		isActivating: Boolean(undeployed && undeployed.status.status !== PendingSafeStatus.AWAITING_EXECUTION)
	};
});
function buildMultiChainItem(item, isCurrentSafe, currentChainId, overviews, resolveBalance, safe, chainConfigs, undeployedSafes, walletAddress) {
	const chainIds = item.safes.map((s) => s.chainId);
	const orderedChainIds = isCurrentSafe ? [currentChainId, ...chainIds.filter((id) => id !== currentChainId)] : chainIds;
	const currentChainOverview = overviews?.find((o) => sameAddress(o.address.value, item.address) && o.chainId === currentChainId);
	const currentChainBalance = resolveBalance(currentChainId, item.address, currentChainOverview);
	return {
		id: `${orderedChainIds[0]}:${item.address}`,
		name: item.name ?? "",
		address: item.address,
		...resolveThresholdAndOwners(isCurrentSafe, safe, currentChainOverview),
		balance: currentChainBalance.balance ?? "0",
		isLoading: currentChainBalance.isLoading,
		chains: mapMultiChainItemChains(chainConfigs, orderedChainIds, item, overviews, resolveBalance, undeployedSafes, walletAddress)
	};
}
export function buildSingleChainItem(item, isCurrentSafe, overviews, resolveBalance, safe, chainConfigs, undeployedSafes, walletAddress) {
	const overview = overviews?.find((o) => sameAddress(o.address.value, item.address) && o.chainId === item.chainId);
	const undeployed = undeployedSafes[item.chainId]?.[item.address];
	const { balance, isLoading } = resolveBalance(item.chainId, item.address, overview);
	return {
		id: `${item.chainId}:${item.address}`,
		name: item.name ?? "",
		address: item.address,
		...resolveThresholdAndOwners(isCurrentSafe, safe, overview),
		balance: balance ?? "0",
		isLoading,
		chains: mapChainIds(chainConfigs, [item.chainId]).map((chain) => ({
			...chain,
			queued: overview?.queued,
			awaitingConfirmation: getOwnerAwaitingConfirmations(overview, walletAddress) || undefined,
			isReadOnly: deriveIsReadOnly(overview, walletAddress, item.isReadOnly ?? false),
			isUndeployed: Boolean(undeployed),
			isActivating: Boolean(undeployed && undeployed.status.status !== PendingSafeStatus.AWAITING_EXECUTION)
		}))
	};
}
/** Portfolio summary balance of a Safe, falling back to its overview rather than showing $0. */
export function useResolveBalance(safes, overviewsLoading) {
	const summaries = usePortfolioSummaries(safes);
	return useCallback((chainId, address, overview) => {
		if (summaries.isEnabled(chainId)) {
			const summary = summaries.getSummary(chainId, address);
			if (summary) return {
				balance: summary.fiatTotal,
				isLoading: false
			};
			if (summaries.isLoading) return {
				balance: undefined,
				isLoading: true
			};
		}
		return {
			balance: overview?.fiatTotal,
			isLoading: overviewsLoading && !overview
		};
	}, [summaries, overviewsLoading]);
}
export function useSpaceSafeSelectorItems() {
	const { workspaceSafes, localSafes, isInSpaceContext } = useSafeBarSafes();
	// Union feeds the overview query once; the two lists are mapped to items separately for the tabs.
	const allSafes = useMemo(() => [...workspaceSafes, ...localSafes], [workspaceSafes, localSafes]);
	const { safe, safeAddress: reduxSafeAddress } = useSafeInfo();
	const urlSafeAddress = useSafeAddressFromUrl();
	const effectiveSafeAddress = urlSafeAddress || reduxSafeAddress;
	const currentChainId = useChainId();
	const { configs: chainConfigs } = useChains();
	const router = useRouter();
	const currency = useAppSelector(selectCurrency);
	const undeployedSafes = useAppSelector(selectUndeployedSafes);
	const { address: walletAddress } = useWallet() || {};
	const spaceId = useCurrentSpaceId();
	const flatSafes = useMemo(() => flattenSafeItems(allSafes), [allSafes]);
	const { data: overviews, isLoading: overviewsLoading, isError: overviewsError, refetch: refetchOverviews } = useGetMultipleSafeOverviewsQuery(flatSafes.length > 0 ? {
		safes: flatSafes,
		currency,
		walletAddress
	} : skipToken);
	const resolveBalance = useResolveBalance(flatSafes, overviewsLoading);
	const buildItems = useCallback((safes) => safes.map((item) => {
		const isCurrentSafe = sameAddress(item.address, effectiveSafeAddress);
		if (isMultiChainSafeItem(item)) {
			return buildMultiChainItem(item, isCurrentSafe, currentChainId, overviews, resolveBalance, safe, chainConfigs, undeployedSafes, walletAddress);
		}
		return buildSingleChainItem(item, isCurrentSafe, overviews, resolveBalance, safe, chainConfigs, undeployedSafes, walletAddress);
	}), [
		effectiveSafeAddress,
		currentChainId,
		safe,
		overviews,
		resolveBalance,
		chainConfigs,
		undeployedSafes,
		walletAddress
	]);
	const workspaceItems = useMemo(() => buildItems(workspaceSafes), [buildItems, workspaceSafes]);
	const localItems = useMemo(() => buildItems(localSafes), [buildItems, localSafes]);
	// Back-compat: the "active" list matches the pre-tabs behaviour (space vs local by context).
	const items = isInSpaceContext ? workspaceItems : localItems;
	const selectedItemId = effectiveSafeAddress ? `${currentChainId}:${effectiveSafeAddress}` : "";
	// A Safe from the Workspace tab opens in that Workspace; one from My accounts opens outside it.
	const handleItemSelect = useCallback((itemId, tab) => {
		const colonIndex = itemId.indexOf(":");
		const chainId = itemId.slice(0, colonIndex);
		const address = itemId.slice(colonIndex + 1);
		const chain = chainConfigs.find((c) => c.chainId === chainId);
		if (!chain) return;
		trackEvent({
			...SPACE_EVENTS.SAFE_SELECTED,
			label: spaceId ?? undefined
		}, {
			workspace_id: spaceId,
			[MixpanelEventParams.SAFE_ADDRESS]: address,
			[MixpanelEventParams.CHAIN_ID]: chainId,
			source: "space_selector"
		});
		router.push({
			pathname: AppRoutes.home,
			query: withSpaceId({ safe: `${chain.shortName}:${address}` }, tab === "workspace" ? spaceId : null)
		});
	}, [
		chainConfigs,
		router,
		spaceId
	]);
	const itemsNotReady = workspaceItems.length === 0 && localItems.length === 0 && !overviewsError;
	return {
		items,
		workspaceItems,
		localItems,
		selectedItemId,
		handleItemSelect,
		isLoading: overviewsLoading || itemsNotReady,
		isError: overviewsError,
		refetch: refetchOverviews,
		isInSpaceContext,
		hasWallet: Boolean(walletAddress)
	};
}
