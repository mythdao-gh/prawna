import { useMemo } from "../../../stubs/react.js";
import partition from "../../../stubs/lodash.js";
import { useGetChainsConfigV2Query } from "../../../@safe-global/store/gateway/index.js";
import { hasFeature } from "../../../@safe-global/utils/utils/chains.js";
import { CONFIG_SERVICE_KEY } from "../../../config/constants.js";
import { useAppSelector } from "../../../store/index.js";
import { selectFeatureFlagOverrides } from "../public/store/featureFlagOverridesSlice.js";
import { SORTED_FEATURES } from "../knownFeatures.js";
import useChainId from "../../../hooks/useChainId.js";
const getChainScope = (chains, feature) => {
	const withFeature = chains.filter((chain) => hasFeature(chain, feature));
	if (withFeature.length === 0) return "off";
	if (withFeature.length === chains.length) return "global";
	return withFeature;
};
/**
* Derives the editor's per-flag display data.
*
* Deliberately reads the **raw** config-service chains (via
* `useGetChainsConfigV2Query` directly, not `useChains`, which applies
* overrides). The editor shows what the config service delivered
* (`configValue` / `chainScope`) alongside the local `override`, so this data
* must stay un-overridden — unlike `useHasFeature`, which reflects overrides.
*/
export const useFeatureFlagEditorData = () => {
	const { data } = useGetChainsConfigV2Query(CONFIG_SERVICE_KEY);
	const overrides = useAppSelector(selectFeatureFlagOverrides);
	const currentChainId = useChainId();
	return useMemo(() => {
		const chains = data ? data.ids.map((id) => data.entities[id]) : [];
		const currentChain = data?.entities[currentChainId];
		// Built in sorted order, and `partition` preserves it, so neither group needs re-sorting.
		const rows = SORTED_FEATURES.map((feature) => {
			const configValue = currentChain ? hasFeature(currentChain, feature) : false;
			const override = overrides[feature];
			return {
				feature,
				chainScope: getChainScope(chains, feature),
				configValue,
				override,
				effective: override ?? configValue,
				matchesCurrentChain: override !== undefined && override === configValue
			};
		});
		const [overridden, rest] = partition(rows, (row) => row.override !== undefined);
		return {
			overridden,
			rest
		};
	}, [
		data,
		overrides,
		currentChainId
	]);
};
