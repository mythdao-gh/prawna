import { useAppSelector } from "../../store/index.js";
import { selectPendingSafeMessageByHash } from "../../store/pendingSafeMessagesSlice.js";
const useIsSafeMessagePending = (messageHash) => {
	return useAppSelector((state) => selectPendingSafeMessageByHash(state, messageHash));
};
export default useIsSafeMessagePending;
