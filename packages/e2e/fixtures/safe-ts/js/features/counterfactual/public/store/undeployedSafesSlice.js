import { createSelector, createSlice } from "../../../../stubs/@reduxjs__toolkit.js";
import { selectChainIdAndSafeAddress } from "../../../../store/common.js";
import { PendingSafeStatus } from "../types.js";
const initialState = {};
export const undeployedSafesSlice = createSlice({
	name: "undeployedSafes",
	initialState,
	reducers: {
		addUndeployedSafe: (state, action) => {
			const { chainId, address, type, safeProps, isCreator = true } = action.payload;
			if (!state[chainId]) {
				state[chainId] = {};
			}
			state[chainId][address] = {
				props: safeProps,
				status: {
					status: PendingSafeStatus.AWAITING_EXECUTION,
					type
				},
				isCreator
			};
		},
		addUndeployedSafes: (_, { payload }) => {
			// We must return as we are overwriting the entire state
			return payload;
		},
		updateUndeployedSafeStatus: (state, action) => {
			const { chainId, address, status } = action.payload;
			if (!state[chainId]?.[address]) return state;
			const existing = state[chainId][address];
			state[chainId][address] = {
				...existing,
				props: existing.props,
				status: {
					...existing.status,
					...status
				}
			};
		},
		removeUndeployedSafe: (state, action) => {
			const { chainId, address } = action.payload;
			if (!state[chainId]) return state;
			delete state[chainId][address];
			if (Object.keys(state[chainId]).length > 0) return state;
			delete state[chainId];
		}
	}
});
export const { removeUndeployedSafe, addUndeployedSafe, updateUndeployedSafeStatus } = undeployedSafesSlice.actions;
export const selectUndeployedSafes = (state) => {
	return state[undeployedSafesSlice.name];
};
export const selectUndeployedSafe = createSelector([selectUndeployedSafes, selectChainIdAndSafeAddress], (undeployedSafes, [chainId, address]) => {
	return undeployedSafes[chainId]?.[address];
});
export const selectIsUndeployedSafe = createSelector([selectUndeployedSafe], (undeployedSafe) => {
	return !!undeployedSafe;
});
