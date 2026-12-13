import { GeoblockingContext } from "../../../../components/common/GeoblockingProvider.js";
import { useHasFeature } from "../../../../hooks/useChains.js";
import { useContext } from "../../../../stubs/react.js";
import { FEATURES } from "../../../../@safe-global/utils/utils/chains.js";
const useIsSwapFeatureEnabled = () => {
	const isBlockedCountry = useContext(GeoblockingContext);
	return useHasFeature(FEATURES.NATIVE_SWAPS) && !isBlockedCountry;
};
export default useIsSwapFeatureEnabled;
