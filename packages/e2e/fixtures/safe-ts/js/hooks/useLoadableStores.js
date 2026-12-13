import { useEffect } from "../stubs/react.js";
import { useAppDispatch } from "../store/index.js";
// Import all the loadable hooks
import useLoadSafeInfo from "./loadables/useLoadSafeInfo.js";
import useLoadTxHistory from "./loadables/useLoadTxHistory.js";
import useLoadTxQueue from "./loadables/useLoadTxQueue.js";
// Import all the loadable slices
import { safeInfoSlice } from "../store/safeInfoSlice.js";
import { txHistorySlice } from "../store/txHistorySlice.js";
import { txQueueSlice } from "../store/txQueueSlice.js";
// Dispatch into the corresponding store when the loadable is loaded
const useUpdateStore = (slice, useLoadHook) => {
	const dispatch = useAppDispatch();
	const [data, error, loading] = useLoadHook();
	const setAction = slice.actions.set;
	useEffect(() => {
		dispatch(setAction({
			data,
			error: data ? undefined : error?.message,
			loading: loading && !data
		}));
	}, [
		dispatch,
		setAction,
		data,
		error,
		loading
	]);
};
const useLoadableStores = () => {
	useUpdateStore(safeInfoSlice, useLoadSafeInfo);
	useUpdateStore(txHistorySlice, useLoadTxHistory);
	useUpdateStore(txQueueSlice, useLoadTxQueue);
};
export default useLoadableStores;
