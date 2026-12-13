import { useHasFeature } from "../../../../hooks/useChains.js";
import useIsStakingFeatureEnabled from "../../hooks/useIsStakingFeatureEnabled.js";
import { FEATURES } from "../../../../@safe-global/utils/utils/chains.js";
const useIsStakingPromoEnabled = () => {
	const isStakingFeatureEnabled = useIsStakingFeatureEnabled();
	return useHasFeature(FEATURES.STAKING_PROMO) && isStakingFeatureEnabled;
};
export default useIsStakingPromoEnabled;
