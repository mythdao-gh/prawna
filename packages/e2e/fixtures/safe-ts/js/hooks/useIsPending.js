import { useAppSelector } from "../store/index.js";
import { selectPendingTxs } from "../store/pendingTxsSlice.js";
const useIsPending = (txId) => {
	const pendingTxs = useAppSelector(selectPendingTxs);
	return !!pendingTxs[txId];
};
export default useIsPending;
