import { setUnauthenticated } from "../../../../store/authSlice.js";
import { sessionItem } from "../../../../services/local-storage/session.js";
/** The Workspaces whose trial-ending reminder was dismissed in this session; a sign-out starts over. */
const seenReminders = sessionItem("safeProTrialReminderSeen");
export const wasTrialReminderSeen = (spaceId) => Boolean(seenReminders.get()?.[spaceId]);
export const markTrialReminderSeen = (spaceId) => seenReminders.set({
	...seenReminders.get() ?? {},
	[spaceId]: true
});
export const _clearTrialReminders = () => seenReminders.remove();
/** Each login gets the reminder once: signing out forgets the dismissals. */
export const trialReminderListener = (listenerMiddleware) => {
	listenerMiddleware.startListening({
		actionCreator: setUnauthenticated,
		effect: () => _clearTrialReminders()
	});
};
