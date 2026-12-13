import { createSlice } from "../stubs/@reduxjs__toolkit.js";
const initialState = {};
export const visitedSafesSlice = createSlice({
	name: "visitedSafes",
	initialState,
	reducers: {
		upsertVisitedSafe: (state, { payload }) => {
			const { chainId, address, lastVisited } = payload;
			state[chainId] ??= {};
			state[chainId][address] = { lastVisited };
		},
		setVisitedSafes: (_, { payload }) => {
			// We must return as we are overwriting the entire state
			return payload;
		}
	}
});
export const { upsertVisitedSafe } = visitedSafesSlice.actions;
export const selectAllVisitedSafes = (state) => {
	return state[visitedSafesSlice.name] || initialState;
};
