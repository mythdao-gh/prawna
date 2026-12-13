import { useMemo } from "../../../../stubs/react.js";
import useChains, { useCurrentChain } from "../../../../hooks/useChains.js";
import { useCompatibleNetworks } from "../../../../@safe-global/utils/features/multichain/hooks/useCompatibleNetworks.js";
import { hasMultiChainAddNetworkFeature } from "../utils/utils.js";
import { useSafeCreationData } from "./useSafeCreationData.js";
export function useAddNetworkState(safeAddress, deployedChainIds) {
	const { configs } = useChains();
	const currentChain = useCurrentChain();
	const isFeatureEnabled = hasMultiChainAddNetworkFeature(currentChain);
	const deployedChainConfigs = useMemo(() => isFeatureEnabled ? configs.filter((c) => deployedChainIds.includes(c.chainId)) : [], [
		isFeatureEnabled,
		configs,
		deployedChainIds
	]);
	const [safeCreationData, safeCreationError, safeCreationLoading] = useSafeCreationData(safeAddress, deployedChainConfigs);
	const allCompatibleChains = useCompatibleNetworks(safeCreationData, configs);
	const availableNetworks = useMemo(() => allCompatibleChains?.filter((config) => !deployedChainIds.includes(config.chainId) && hasMultiChainAddNetworkFeature(config)) ?? [], [allCompatibleChains, deployedChainIds]);
	const noAvailableNetworks = availableNetworks.length > 0 && availableNetworks.every((c) => !c.available);
	const isUnsupportedSafeCreationVersion = Boolean(safeCreationData && !allCompatibleChains?.length);
	const unavailableReason = (() => {
		if (!isFeatureEnabled) return null;
		if (safeCreationError) return "safe-specific";
		if (safeCreationData && noAvailableNetworks) return "safe-specific";
		if (isUnsupportedSafeCreationVersion) return "outdated-mastercopy";
		return null;
	})();
	return {
		loading: safeCreationLoading,
		availableNetworks: unavailableReason ? [] : availableNetworks,
		unavailableReason,
		error: safeCreationError,
		isFeatureEnabled
	};
}
