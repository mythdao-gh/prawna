import { useCallback, useMemo } from "../../../../stubs/react.js";
import { useRouter } from "../../../../stubs/next.js";
import { isMultiChainSafeItem } from "../../../../hooks/safes/isMultiChainSafeItem.js";
import useSafeInfo from "../../../../hooks/useSafeInfo.js";
import useChainId from "../../../../hooks/useChainId.js";
import useChains from "../../../../hooks/useChains.js";
import { useSafeAddressFromUrl } from "../../../../hooks/useSafeAddressFromUrl.js";
import { AppRoutes } from "../../../../config/routes.js";
import { trackEvent } from "../../../../services/analytics/index.js";
import { SPACE_EVENTS } from "../../../../services/analytics/events/spaces.js";
import { MixpanelEventParams } from "../../../../services/analytics/mixpanel-events.js";
import { useCurrentSpaceId } from "../../../../features/spaces/public/hooks/useCurrentSpaceId.js";
import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
import { useSafeBarSafes } from "./useSafeBarSafes.js";
import { withSpaceId } from "../../../../hooks/useUrlSpaceId.js";
export function useSpaceChainSelector() {
	const { chainSelectorSafes: allSafes } = useSafeBarSafes();
	const { safeAddress: reduxSafeAddress } = useSafeInfo();
	const urlSafeAddress = useSafeAddressFromUrl();
	const safeAddress = urlSafeAddress || reduxSafeAddress;
	const selectedChainId = useChainId();
	const { configs: chainConfigs } = useChains();
	const router = useRouter();
	const spaceId = useCurrentSpaceId();
	const { deployedChains, deployedChainIds, safeName } = useMemo(() => {
		const currentSafe = allSafes.find((s) => sameAddress(s.address, safeAddress));
		if (!currentSafe) return {
			deployedChains: [],
			deployedChainIds: [],
			safeName: undefined
		};
		const chainIds = isMultiChainSafeItem(currentSafe) ? currentSafe.safes.map((s) => s.chainId) : [currentSafe.chainId];
		const resolvedChains = chainIds.map((id) => {
			const chain = chainConfigs.find((c) => c.chainId === id);
			return {
				chainId: id,
				chainName: chain?.chainName ?? id,
				chainLogoUri: chain?.chainLogoUri ?? null,
				shortName: chain?.shortName ?? id
			};
		});
		return {
			deployedChains: resolvedChains,
			deployedChainIds: chainIds,
			safeName: currentSafe.name
		};
	}, [
		allSafes,
		safeAddress,
		chainConfigs
	]);
	const handleChainChange = useCallback((chainId) => {
		const chain = chainConfigs.find((c) => c.chainId === chainId);
		if (!chain) return;
		trackEvent({
			...SPACE_EVENTS.CHAIN_SWITCHED,
			label: spaceId ?? undefined
		}, {
			spaceId,
			[MixpanelEventParams.SAFE_ADDRESS]: safeAddress,
			[MixpanelEventParams.CHAIN_ID]: chainId
		});
		router.push({
			pathname: AppRoutes.home,
			query: withSpaceId({ safe: `${chain.shortName}:${safeAddress}` }, spaceId)
		});
	}, [
		chainConfigs,
		router,
		safeAddress,
		spaceId
	]);
	return {
		deployedChains,
		selectedChainId,
		deployedChainIds,
		safeAddress,
		safeName,
		handleChainChange
	};
}
