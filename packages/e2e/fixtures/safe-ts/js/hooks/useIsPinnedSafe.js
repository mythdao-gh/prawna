import { useAppSelector } from "../store/index.js";
import { selectAllAddedSafes } from "../store/addedSafesSlice.js";
import useSafeInfo from "./useSafeInfo.js";
import { sameAddress } from "../@safe-global/utils/utils/addresses.js";
/**
* Hook to check if the current safe is pinned (in the user's trusted list)
*
* @returns true if the current safe is pinned, false otherwise
*/
const useIsPinnedSafe = () => {
	const { safe, safeAddress } = useSafeInfo();
	const addedSafes = useAppSelector(selectAllAddedSafes);
	const chainId = safe?.chainId;
	if (!chainId || !safeAddress) return false;
	// Use case-insensitive comparison to handle addresses with different casing
	const chainSafes = addedSafes[chainId];
	if (!chainSafes) return false;
	return Object.keys(chainSafes).some((addr) => sameAddress(addr, safeAddress));
};
export default useIsPinnedSafe;
