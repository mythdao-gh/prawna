import { GeoblockingContext } from "../../../components/common/GeoblockingProvider.js";
import { useHasFeature } from "../../../hooks/useChains.js";
import { useContext } from "../../../stubs/react.js";
import { FEATURES } from "../../../@safe-global/utils/utils/chains.js";
const useIsStakingFeatureEnabled = () => {
	const isBlockedCountry = useContext(GeoblockingContext);
	return useHasFeature(FEATURES.STAKING) && !isBlockedCountry;
};
export default useIsStakingFeatureEnabled;
