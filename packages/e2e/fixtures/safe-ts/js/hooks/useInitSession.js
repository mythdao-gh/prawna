import { useAppDispatch } from "../store/index.js";
import { setLastChainId, setLastSafeAddress } from "../store/sessionSlice.js";
import { useEffect } from "../stubs/react.js";
import { useUrlChain } from "./useChainId.js";
import useSafeInfo from "./useSafeInfo.js";
export const useInitSession = () => {
	const dispatch = useAppDispatch();
	const urlChain = useUrlChain();
	const chainId = urlChain.status === "resolved" ? urlChain.chainId : undefined;
	// N.B. only successfully loaded Safes, don't use useSafeAddress() here!
	const { safe, safeAddress } = useSafeInfo();
	useEffect(() => {
		if (chainId) {
			dispatch(setLastChainId(chainId));
		}
	}, [dispatch, chainId]);
	useEffect(() => {
		if (!safeAddress) return;
		dispatch(setLastSafeAddress({
			// This chainId isn't necessarily the same as the current chainId
			chainId: safe.chainId,
			safeAddress
		}));
	}, [
		dispatch,
		safe.chainId,
		safeAddress
	]);
};
