import { useHasFeature } from "../../../../hooks/useChains.js";
import { FEATURES } from "../../../../@safe-global/utils/utils/chains.js";
export const useIsSafenetChecksEnabled = () => useHasFeature(FEATURES.SAFENET_CHECKS) === true;
