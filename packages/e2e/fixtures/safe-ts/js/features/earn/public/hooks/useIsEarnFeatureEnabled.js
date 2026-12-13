import { useHasFeature } from "../../../../hooks/useChains.js";
import { FEATURES } from "../../../../@safe-global/utils/utils/chains.js";
import { useContext } from "../../../../stubs/react.js";
import { GeoblockingContext } from "../../../../components/common/GeoblockingProvider.js";
export function useIsEarnFeatureEnabled() {
	const isBlockedCountry = useContext(GeoblockingContext);
	const hasFeature = useHasFeature(FEATURES.EARN);
	if (hasFeature === undefined) {
		return undefined;
	}
	return hasFeature && !isBlockedCountry;
}
export const useIsEarnPromoEnabled = () => {
	const featureEnabled = useIsEarnFeatureEnabled();
	return useHasFeature(FEATURES.EARN_PROMO) && featureEnabled;
};
