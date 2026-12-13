import { cgwApi as workspaceNotesApi } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { Errors, logError } from "../../../../services/exceptions/index.js";
import { trackEvent } from "../../../../services/analytics/index.js";
import { TX_NOTE_EVENTS } from "../../../../services/analytics/events/tx-notes.js";
import { noteEventProps } from "../../utils.js";
export const workspaceNotesListener = (listenerMiddleware) => {
	const notesRejected = workspaceNotesApi?.endpoints?.spaceTransactionsGetNotesV1?.matchRejected;
	const proposeFulfilled = workspaceNotesApi?.endpoints?.spaceTransactionsProposeTransactionV1?.matchFulfilled;
	// Tests that mock the store module leave no endpoints to watch.
	if (!notesRejected || !proposeFulfilled) return;
	listenerMiddleware.startListening({
		matcher: notesRejected,
		effect: (action) => {
			if (action.meta.condition || action.meta.aborted) return;
			logError(Errors._825, action.payload ?? action.error);
		}
	});
	// Only the plan with notes lets CGW save one; it answers null for a note it did not save
	listenerMiddleware.startListening({
		matcher: proposeFulfilled,
		effect: ({ payload, meta }) => {
			if (!payload.workspaceNote) return;
			trackEvent(TX_NOTE_EVENTS.WORKSPACE_NOTE_ADDED, noteEventProps(meta.arg.originalArgs.chainId, true));
		}
	});
};
