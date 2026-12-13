import { useHasFeature } from "../../../../hooks/useChains.js";
import { FEATURES } from "../../../../@safe-global/utils/utils/chains.js";
const useIsPositionsFeatureEnabled = () => {
	return useHasFeature(FEATURES.POSITIONS);
};
export default useIsPositionsFeatureEnabled;
