import { FEATURES } from "../@safe-global/utils/utils/chains.js";
import { useDefaultChainHasFeature } from "./useDefaultChainHasFeature.js";
export const useIsWorkspaceWizardEnabled = () => useDefaultChainHasFeature(FEATURES.WORKSPACE_ONBOARDING_V2);
