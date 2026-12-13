import { createSlice } from "../../../../stubs/@reduxjs__toolkit.js";
const initialState = {};
export const hnSessionSlice = createSlice({
	name: "hnSession",
	initialState,
	reducers: {
		hnSessionRejected: (state, { payload }) => {
			state.rejectedAuthorization = payload;
		},
		hnSessionRejectionCleared: (state) => {
			delete state.rejectedAuthorization;
		}
	}
});
export const { hnSessionRejected, hnSessionRejectionCleared } = hnSessionSlice.actions;
export const selectRejectedHypernativeAuthorization = (state) => state[hnSessionSlice.name]?.rejectedAuthorization;
