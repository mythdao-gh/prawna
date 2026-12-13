import { createSlice } from "../../../../stubs/@reduxjs__toolkit.js";
const initialState = [];
const matches = (entry, target) => entry.chainId === target.chainId && entry.address === target.address;
export const pendingCfDeletesSlice = createSlice({
	name: "pendingCfDeletes",
	initialState,
	reducers: {
		enqueuePendingCfDelete: (state, action) => {
			if (state.some((entry) => matches(entry, action.payload))) return state;
			state.push(action.payload);
		},
		removePendingCfDelete: (state, action) => {
			return state.filter((entry) => !matches(entry, action.payload));
		},
		clearPendingCfDeletes: () => initialState
	}
});
export const { enqueuePendingCfDelete, removePendingCfDelete, clearPendingCfDeletes } = pendingCfDeletesSlice.actions;
export const selectPendingCfDeletes = (state) => {
	return state[pendingCfDeletesSlice.name];
};
