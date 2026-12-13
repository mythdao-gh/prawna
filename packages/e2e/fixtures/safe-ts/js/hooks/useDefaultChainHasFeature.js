import { hasFeature } from "../@safe-global/utils/utils/chains.js";
import { useChain } from "./useChains.js";
import { DEFAULT_CHAIN_ID } from "../config/constants.js";
/** For flows that run before a chain is picked, such as the Workspace onboarding; undefined while the chain loads. */
export const useDefaultChainHasFeature = (feature) => {
	const chain = useChain(String(DEFAULT_CHAIN_ID));
	if (!chain) return undefined;
	return hasFeature(chain, feature);
};
