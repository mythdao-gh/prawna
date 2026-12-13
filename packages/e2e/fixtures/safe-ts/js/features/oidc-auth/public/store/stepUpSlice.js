import { createSlice } from "../../../../stubs/@reduxjs__toolkit.js";
const initialState = { status: "idle" };
export const stepUpSlice = createSlice({
	name: "stepUp",
	initialState,
	reducers: {
		stepUpRequested: (state) => {
			state.status = "prompt";
		},
		stepUpPopupOpened: (state) => {
			state.status = "waiting";
		},
		stepUpPopupBlocked: (state) => {
			state.status = "blocked";
		},
		stepUpFailed: (state) => {
			state.status = "failed";
		},
		stepUpSettled: (state) => {
			state.status = "idle";
		}
	}
});
export const { stepUpRequested, stepUpPopupOpened, stepUpPopupBlocked, stepUpFailed, stepUpSettled } = stepUpSlice.actions;
export const selectStepUpStatus = (state) => state.stepUp.status;
