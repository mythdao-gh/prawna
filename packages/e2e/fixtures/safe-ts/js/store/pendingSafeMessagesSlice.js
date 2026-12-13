import { createSelector, createSlice } from "../stubs/@reduxjs__toolkit.js";
const initialState = {};
export const pendingSafeMessagesSlice = createSlice({
	name: "pendingSafeMessages",
	initialState,
	reducers: {
		setPendingSafeMessage: (state, action) => {
			state[action.payload] = true;
		},
		clearPendingSafeMessage: (state, action) => {
			delete state[action.payload];
		}
	}
});
export const { setPendingSafeMessage, clearPendingSafeMessage } = pendingSafeMessagesSlice.actions;
export const selectPendingSafeMessages = (state) => {
	return state[pendingSafeMessagesSlice.name];
};
export const selectPendingSafeMessageByHash = createSelector([selectPendingSafeMessages, (_, messageHash) => messageHash], (pendingSignedMessages, messageHash) => !!pendingSignedMessages[messageHash]);
