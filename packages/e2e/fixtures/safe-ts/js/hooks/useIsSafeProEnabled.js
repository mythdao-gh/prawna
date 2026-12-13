import { useHasFeature } from "./useChains.js";
import { FEATURES } from "../@safe-global/utils/utils/chains.js";
/** SAFE_PRO on the current chain; undefined while the chain config loads. */
export const useSafeProFlag = () => useHasFeature(FEATURES.SAFE_PRO);
/** SAFE_PRO on the current chain: Safe Pro is live. False while the chain config loads. */
export const useIsSafeProEnabled = () => useSafeProFlag() === true;
