import { createSelector, createSlice } from "../../../../stubs/@reduxjs__toolkit.js";
import { isKnownFeature } from "../../knownFeatures.js";
const initialState = {};
export const featureFlagOverridesSlice = createSlice({
	name: "featureFlagOverrides",
	initialState,
	reducers: {
		setOverride: (state, { payload }) => {
			state[payload.feature] = payload.value;
		},
		clearOverride: (state, { payload }) => {
			delete state[payload];
		},
		/**
		* Resets the flags this build declares, and only those. Overrides of flags it does not know
		* belong to the branch that declared them — that branch's editor is the only place they can be
		* seen, so this one must not silently wipe them.
		*/
		clearAllOverrides: (state) => Object.fromEntries(Object.entries(state).filter(([feature]) => !isKnownFeature(feature)))
	}
});
export const { setOverride, clearOverride, clearAllOverrides } = featureFlagOverridesSlice.actions;
export const selectFeatureFlagOverrides = (state) => state[featureFlagOverridesSlice.name] || initialState;
/**
* Counts only overrides of flags this build declares — the editor lists `FEATURES` and nothing
* else, so counting a leftover would badge an override the user can neither see nor clear.
*/
export const selectOverrideCount = createSelector(selectFeatureFlagOverrides, (overrides) => Object.keys(overrides).filter(isKnownFeature).length);
