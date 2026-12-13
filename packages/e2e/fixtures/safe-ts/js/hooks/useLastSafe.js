import { useAppSelector } from "../store/index.js";
import { selectLastSafeAddress } from "../store/sessionSlice.js";
import { useCurrentChain } from "./useChains.js";
const useLastSafe = () => {
	const chainInfo = useCurrentChain();
	const chainId = chainInfo?.chainId || "";
	const prefix = chainInfo?.shortName || "";
	const lastSafeAddress = useAppSelector((state) => selectLastSafeAddress(state, chainId));
	return prefix && lastSafeAddress ? `${prefix}:${lastSafeAddress}` : undefined;
};
export default useLastSafe;
