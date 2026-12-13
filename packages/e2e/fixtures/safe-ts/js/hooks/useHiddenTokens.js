import { useAppSelector } from "../store/index.js";
import { selectHiddenTokensPerChain } from "../store/settingsSlice.js";
import useChainId from "./useChainId.js";
const useHiddenTokens = () => {
	const chainId = useChainId();
	return useAppSelector((state) => selectHiddenTokensPerChain(state, chainId));
};
export default useHiddenTokens;
