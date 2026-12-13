import { useCurrentChain } from "./useChains.js";
import { getNativeTokenDisplay, NATIVE_TOKEN_DISPLAY_DEFAULT } from "../@safe-global/utils/utils/chains.js";
export const useNativeTokenDisplay = () => {
	const chain = useCurrentChain();
	return chain ? getNativeTokenDisplay(chain) : NATIVE_TOKEN_DISPLAY_DEFAULT;
};
