import { createSlice } from "../../../../stubs/@reduxjs__toolkit.js";
const initialState = { resumeOffer: "unknown" };
export const workspaceWizardSlice = createSlice({
	name: "workspaceWizard",
	initialState,
	reducers: {
		wizardStepOpened: (state, { payload: isFirstStep }) => {
			if (state.resumeOffer === "unknown") state.resumeOffer = isFirstStep ? "offer" : "done";
			else if (!isFirstStep) state.resumeOffer = "done";
		},
		resumeOfferAnswered: (state) => {
			state.resumeOffer = "done";
		},
		wizardLeft: (state) => {
			state.resumeOffer = "unknown";
		}
	}
});
export const { wizardStepOpened, resumeOfferAnswered, wizardLeft } = workspaceWizardSlice.actions;
export const selectIsResumeOffered = (state) => state[workspaceWizardSlice.name].resumeOffer === "offer";
