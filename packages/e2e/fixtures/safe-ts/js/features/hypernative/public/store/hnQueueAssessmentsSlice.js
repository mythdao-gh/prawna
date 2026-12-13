import { createSelector, createSlice } from "../../../../stubs/@reduxjs__toolkit.js";
import { hnSessionRejectionCleared } from "./hnSessionSlice.js";
const initialState = { assessments: {} };
export const hnQueueAssessmentsSlice = createSlice({
	name: "hnQueueAssessments",
	initialState,
	reducers: {
		setBatchAssessments: (state, { payload }) => {
			state.assessments = {
				...state.assessments,
				...payload
			};
		},
		clearAssessments: (state) => {
			state.assessments = {};
		}
	},
	extraReducers: (builder) => {
		// Results from the rejected session are failures, so fetch them again after the new login
		builder.addCase(hnSessionRejectionCleared, (state) => {
			state.assessments = {};
		});
	}
});
export const { setBatchAssessments, clearAssessments } = hnQueueAssessmentsSlice.actions;
const selectQueueAssessments = (state) => state[hnQueueAssessmentsSlice.name] || initialState;
export const selectAssessmentsByHashes = createSelector([selectQueueAssessments, (_, hashes) => hashes], (assessmentsState, hashes) => {
	const result = {};
	hashes.forEach((hash) => {
		if (Object.hasOwn(assessmentsState.assessments, hash)) {
			result[hash] = assessmentsState.assessments[hash];
		}
	});
	return result;
});
