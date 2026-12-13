import { useCurrentChain } from "../../../../hooks/useChains.js";
import { isPayFromSafeAvailable } from "../utils/isPayFromSafeAvailable.js";
/** `PAY_FROM_SAFE` in the chain's relayer options (no feature flag); undefined while the chain is unknown. */
export const useIsPayFromSafeEnabled = () => {
	const chain = useCurrentChain();
	if (!chain) return undefined;
	return isPayFromSafeAvailable(chain);
};
