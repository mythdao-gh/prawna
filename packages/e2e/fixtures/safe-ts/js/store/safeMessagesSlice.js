import { cgwApi as messagesApi } from "../@safe-global/store/gateway/AUTO_GENERATED/messages.js";
import { safeMsgDispatch, SafeMsgEvent } from "../services/safe-messages/safeMsgEvents.js";
import { isSafeMessageListItem } from "../utils/safe-message-guards.js";
import { selectPendingSafeMessages } from "./pendingSafeMessagesSlice.js";
/**
* Listen for changes in safe messages from RTK Query and dispatch update events
* This replaces the old Redux slice-based listener
*/
export const safeMessagesListener = (listenerMiddleware) => {
	// Check if endpoint exists before setting up listener (may not exist in test environment)
	if (!messagesApi.endpoints?.messagesGetMessagesBySafeV1?.matchFulfilled) {
		return;
	}
	listenerMiddleware.startListening({
		matcher: messagesApi.endpoints.messagesGetMessagesBySafeV1.matchFulfilled,
		effect: (action, listenerApi) => {
			if (!action.payload) {
				return;
			}
			const pendingMsgs = selectPendingSafeMessages(listenerApi.getState());
			for (const result of action.payload.results) {
				if (!isSafeMessageListItem(result)) {
					continue;
				}
				const { messageHash } = result;
				if (pendingMsgs[messageHash]) {
					safeMsgDispatch(SafeMsgEvent.UPDATED, { messageHash });
				}
			}
		}
	});
};
