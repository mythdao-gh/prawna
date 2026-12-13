import { useMemo } from "../../../../stubs/react.js";
import useChains, { useChain } from "../../../../hooks/useChains.js";
import { isAllowlistEnabled } from "../services/allowlistAvailability.js";
export const useIsAllowlistEnabled = (chainId) => {
	const chain = useChain(chainId);
	return !!chain && isAllowlistEnabled(chain);
};
export const useIsAllowlistAvailableInSpace = () => {
	const { configs } = useChains();
	return useMemo(() => configs.some(isAllowlistEnabled), [configs]);
};
