import { useHasFeature } from "../../../../hooks/useChains.js";
import { FEATURES } from "../../../../@safe-global/utils/utils/chains.js";
export function useIsNoFeeCampaignEnabled() {
	return useHasFeature(FEATURES.NO_FEE_NOVEMBER);
}
