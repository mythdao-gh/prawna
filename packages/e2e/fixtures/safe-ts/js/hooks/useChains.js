import { useMemo } from "../stubs/react.js";
import { useGetChainsConfigV2Query } from "../@safe-global/store/gateway/index.js";
import useChainId from "./useChainId.js";
import { hasFeature } from "../@safe-global/utils/utils/chains.js";
import { getRtkQueryErrorMessage } from "../utils/rtkQuery.js";
import { CONFIG_SERVICE_KEY } from "../config/constants.js";
import { useChainsWithOverrides } from "../features/feature-flag-overrides/public/hooks/useChainOverrides.js";
const useChains = () => {
	const { data, error, isLoading } = useGetChainsConfigV2Query(CONFIG_SERVICE_KEY);
	const rawConfigs = useMemo(() => data ? data.ids.map((id) => data.entities[id]) : [], [data]);
	const configs = useChainsWithOverrides(rawConfigs);
	return useMemo(() => ({
		configs,
		error: error ? getRtkQueryErrorMessage(error) : undefined,
		loading: isLoading
	}), [
		configs,
		error,
		isLoading
	]);
};
export default useChains;
export const useChain = (chainId) => {
	const { data } = useGetChainsConfigV2Query(CONFIG_SERVICE_KEY);
	const rawChain = data?.entities[chainId];
	const rawChains = useMemo(() => rawChain ? [rawChain] : [], [rawChain]);
	return useChainsWithOverrides(rawChains)[0];
};
export const useCurrentChain = () => {
	const chainId = useChainId();
	return useChain(chainId);
};
/**
* Checks if a feature is enabled on the current chain.
*
* @param feature name of the feature to check for
* @returns `true`, if the feature is enabled on the current chain. Otherwise `false`
*/
export const useHasFeature = (feature) => {
	const currentChain = useCurrentChain();
	return currentChain ? hasFeature(currentChain, feature) : undefined;
};
