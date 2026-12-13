import { createSlice } from "../../../../stubs/@reduxjs__toolkit.js";
const initialState = { open: false };
export const globalSearchSlice = createSlice({
	name: "globalSearch",
	initialState,
	reducers: {
		openGlobalSearch: (state) => {
			state.open = true;
		},
		closeGlobalSearch: (state) => {
			state.open = false;
		},
		toggleGlobalSearch: (state) => {
			state.open = !state.open;
		}
	}
});
export const { openGlobalSearch, closeGlobalSearch, toggleGlobalSearch } = globalSearchSlice.actions;
export const selectGlobalSearchOpen = (state) => state[globalSearchSlice.name].open;
