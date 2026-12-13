import { createSelector } from "../stubs/@reduxjs__toolkit.js";
import { createSlice } from "../stubs/@reduxjs__toolkit.js";
const initialState = {};
export const safeAppsSlice = createSlice({
	name: "safeApps",
	initialState,
	reducers: {
		setPinned: (state, { payload }) => {
			const { pinned, chainId } = payload;
			// Initialise chain-specific state
			state[chainId] ??= {
				pinned: [],
				opened: []
			};
			// If apps were opened before any were pinned, no pinned array exists
			state[chainId].pinned ??= [];
			state[chainId].pinned = pinned;
		},
		markOpened: (state, { payload }) => {
			const { id, chainId } = payload;
			// Initialise chain-specific state
			state[chainId] ??= {
				pinned: [],
				opened: []
			};
			// If apps were pinned before any were opened, no opened array exists
			state[chainId].opened ??= [];
			if (!state[chainId].opened.includes(id)) {
				state[chainId].opened.push(id);
			}
		},
		setSafeApps: (_, { payload }) => {
			// We must return as we are overwriting the entire state
			return payload;
		}
	}
});
export const { setPinned, markOpened } = safeAppsSlice.actions;
export const selectSafeApps = (state) => {
	return state[safeAppsSlice.name];
};
const selectSafeAppsPerChain = createSelector([selectSafeApps, (_, chainId) => chainId], (safeApps, chainId) => {
	return safeApps[chainId];
});
export const selectPinned = createSelector([selectSafeAppsPerChain], (safeAppsPerChain) => {
	return safeAppsPerChain?.pinned || [];
});
export const selectOpened = createSelector([selectSafeAppsPerChain], (safeAppsPerChain) => {
	return safeAppsPerChain?.opened || [];
});
