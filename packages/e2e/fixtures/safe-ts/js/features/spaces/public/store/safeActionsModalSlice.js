import { createSlice } from "../../../../stubs/@reduxjs__toolkit.js";
export let ESafeAction = /* @__PURE__ */ function(ESafeAction) {
	ESafeAction["Send"] = "send";
	ESafeAction["Receive"] = "receive";
	ESafeAction["Swap"] = "swap";
	ESafeAction["BuildTransaction"] = "buildTransaction";
	ESafeAction["NewTransaction"] = "newTransaction";
	return ESafeAction;
}({});
const initialState = {
	opened: false,
	type: ESafeAction.Send
};
export const safeActionsModalSlice = createSlice({
	name: "safeActionsModal",
	initialState,
	reducers: {
		openSafeActionsModal: (state, action) => {
			state.opened = true;
			state.type = action.payload.type;
		},
		closeSafeActionsModal: (state) => {
			state.opened = false;
		}
	}
});
export const { openSafeActionsModal, closeSafeActionsModal } = safeActionsModalSlice.actions;
export const selectSafeActionsModal = (state) => state[safeActionsModalSlice.name];
export const selectSafeActionsModalOpen = (state) => state[safeActionsModalSlice.name].opened;
export const selectSafeActionsModalType = (state) => state[safeActionsModalSlice.name].type;
