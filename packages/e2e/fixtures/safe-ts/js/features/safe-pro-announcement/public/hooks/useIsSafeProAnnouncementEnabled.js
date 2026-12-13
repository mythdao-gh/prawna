import { useHasFeature } from "../../../../hooks/useChains.js";
import { FEATURES } from "../../../../@safe-global/utils/utils/chains.js";
export const useIsSafeProAnnouncementEnabled = () => useHasFeature(FEATURES.SAFE_PRO_ANNOUNCEMENT) === true;
