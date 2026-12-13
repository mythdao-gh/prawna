import { useHasFeature } from "../../../../hooks/useChains.js";
import { FEATURES } from "../../../../@safe-global/utils/utils/chains.js";
export function useIsRecoverySupported() {
	return useHasFeature(FEATURES.RECOVERY) ?? false;
}
