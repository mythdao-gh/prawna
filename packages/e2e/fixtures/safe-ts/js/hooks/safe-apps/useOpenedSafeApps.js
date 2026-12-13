import { useCallback } from "../../stubs/react.js";
import useChainId from "../useChainId.js";
import { useAppDispatch, useAppSelector } from "../../store/index.js";
import { selectOpened, markOpened } from "../../store/safeAppsSlice.js";
// Return the ids of Safe Apps previously opened by the user
export const useOpenedSafeApps = () => {
	const chainId = useChainId();
	const dispatch = useAppDispatch();
	const openedSafeAppIds = useAppSelector((state) => selectOpened(state, chainId));
	const markSafeAppOpened = useCallback((id) => {
		dispatch(markOpened({
			id,
			chainId
		}));
	}, [dispatch, chainId]);
	return {
		openedSafeAppIds,
		markSafeAppOpened
	};
};
