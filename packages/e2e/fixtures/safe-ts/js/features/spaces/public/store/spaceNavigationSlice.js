import { createSlice } from "../../../../stubs/@reduxjs__toolkit.js";
const initialState = { origin: null };
export const spaceNavigationSlice = createSlice({
	name: "spaceNavigation",
	initialState,
	reducers: { setLastUsedSpaceOrigin: (state, action) => {
		state.origin = action.payload;
	} }
});
export const { setLastUsedSpaceOrigin } = spaceNavigationSlice.actions;
export const selectLastUsedSpaceOrigin = (state) => state[spaceNavigationSlice.name].origin;
