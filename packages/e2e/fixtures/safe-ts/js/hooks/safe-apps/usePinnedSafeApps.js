import { useCallback, useMemo } from "../../stubs/react.js";
import { useAppDispatch, useAppSelector } from "../../store/index.js";
import { selectPinned, setPinned } from "../../store/safeAppsSlice.js";
import useChainId from "../useChainId.js";
// Return the pinned app ids across all chains
export const usePinnedSafeApps = () => {
	const chainId = useChainId();
	const pinned = useAppSelector((state) => selectPinned(state, chainId));
	const pinnedSafeAppIds = useMemo(() => new Set(pinned), [pinned]);
	const dispatch = useAppDispatch();
	const updatePinnedSafeApps = useCallback((ids) => {
		dispatch(setPinned({
			pinned: Array.from(ids),
			chainId
		}));
	}, [dispatch, chainId]);
	return {
		pinnedSafeAppIds,
		updatePinnedSafeApps
	};
};
