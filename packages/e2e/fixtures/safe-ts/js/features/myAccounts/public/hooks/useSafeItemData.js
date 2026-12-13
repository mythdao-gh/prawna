import { useMemo, useRef } from "../../../../stubs/react.js";
import { useRouter } from "../../../../stubs/next.js";
import { skipToken } from "../../../../stubs/@reduxjs__toolkit__query.js";
import { useAppSelector } from "../../../../store/index.js";
import { useChain } from "../../../../hooks/useChains.js";
import useSafeAddress from "../../../../hooks/useSafeAddress.js";
import useChainId from "../../../../hooks/useChainId.js";
import useWallet from "../../../../hooks/wallets/useWallet.js";
import useOnceVisible from "../../../../hooks/useOnceVisible.js";
import { useGetHref } from "../../../../hooks/safes/useGetHref.js";
import { selectUndeployedSafe } from "../../../counterfactual/public/store/undeployedSafesSlice.js";
import { extractCounterfactualSafeSetup, isPredictedSafeProps } from "../../../counterfactual/public/utils/typeGuards.js";
import { hasMultiChainAddNetworkFeature } from "../../../multichain/public/utils/utils.js";
import { selectAllAddressBooks } from "../../../../store/addressBookSlice.js";
import { useGetSafeOverviewQuery } from "../../../../store/api/gateway/index.js";
import { defaultSafeInfo } from "../../../../@safe-global/store/slices/SafeInfo/utils.js";
import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
import { AppRoutes } from "../../../../config/routes.js";
import { OVERVIEW_LABELS } from "../../../../services/analytics/events/overview.js";
export function useSafeItemData(safeItem, options) {
	const { chainId, address, isReadOnly } = safeItem;
	const providedSafeOverview = options?.safeOverview;
	const isSpaceSafe = options?.isSpaceSafe ?? false;
	const router = useRouter();
	const chain = useChain(chainId);
	const safeAddress = useSafeAddress();
	const currChainId = useChainId();
	const { address: walletAddress } = useWallet() ?? {};
	const elementRef = useRef(null);
	const isVisible = useOnceVisible(elementRef);
	const getHref = useGetHref(router);
	const undeployedSafe = useAppSelector((state) => selectUndeployedSafe(state, chainId, address));
	const name = useAppSelector(selectAllAddressBooks)[chainId]?.[address];
	const isCurrentSafe = chainId === currChainId && sameAddress(safeAddress, address);
	const isWelcomePage = router.pathname === AppRoutes.welcome.accounts;
	const href = useMemo(() => {
		return chain ? getHref(chain, address) : "";
	}, [
		chain,
		getHref,
		address
	]);
	const isActivating = undeployedSafe ? undeployedSafe.status.status !== "AWAITING_EXECUTION" : false;
	const counterfactualSetup = undeployedSafe ? extractCounterfactualSafeSetup(undeployedSafe, chain?.chainId) : undefined;
	const addNetworkFeatureEnabled = hasMultiChainAddNetworkFeature(chain);
	const isReplayable = addNetworkFeatureEnabled && !isReadOnly && (!undeployedSafe || !isPredictedSafeProps(undeployedSafe.props));
	const { data: fetchedSafeOverview } = useGetSafeOverviewQuery(undeployedSafe || !isVisible || providedSafeOverview !== undefined ? skipToken : {
		chainId: safeItem.chainId,
		safeAddress: safeItem.address,
		walletAddress
	});
	const safeOverview = providedSafeOverview ?? fetchedSafeOverview;
	const threshold = safeOverview?.threshold ?? counterfactualSetup?.threshold ?? defaultSafeInfo.threshold;
	const owners = safeOverview?.owners ?? counterfactualSetup?.owners.map((addr) => ({ value: addr })) ?? defaultSafeInfo.owners;
	const trackingLabel = isWelcomePage ? OVERVIEW_LABELS.login_page : isSpaceSafe ? OVERVIEW_LABELS.space_page : OVERVIEW_LABELS.sidebar;
	return {
		// Core data
		chain,
		name,
		href,
		safeOverview,
		walletAddress,
		// Derived state
		isCurrentSafe,
		isActivating,
		isReplayable,
		isWelcomePage,
		// Safe details
		threshold,
		owners,
		// Counterfactual
		undeployedSafe,
		counterfactualSetup,
		// Visibility tracking
		elementRef,
		isVisible,
		// Analytics
		trackingLabel
	};
}
