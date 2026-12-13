import { useAppSelector } from "../store/index.js";
import { selectIsCuratedNestedSafe } from "../store/settingsSlice.js";
import useSafeInfo from "./useSafeInfo.js";
import useIsPinnedSafe from "./useIsPinnedSafe.js";
import { useIsSafeInCurrentSpace } from "../features/spaces/public/hooks/useIsSafeInCurrentSpace.js";
/**
* Hook to check if the current safe is trusted.
* A safe is trusted if either:
* 1. Pinned (explicitly added to addedSafes by the user)
* 2. Curated as a nested safe under any parent safe
* 3. In the Workspace of the URL
*
* @returns true if the current safe is trusted, false otherwise
*/
const useIsTrustedSafe = () => {
	const isPinned = useIsPinnedSafe();
	const { safe, safeAddress } = useSafeInfo();
	const isCurated = useAppSelector((state) => safeAddress ? selectIsCuratedNestedSafe(state, safeAddress) : false);
	const isInCurrentSpace = useIsSafeInCurrentSpace(safe.chainId, safeAddress);
	return isPinned || isCurated || isInCurrentSpace;
};
export default useIsTrustedSafe;
