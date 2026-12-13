import { createSelector, createSlice } from "../stubs/@reduxjs__toolkit.js";
const initialState = {};
export const addedSafesSlice = createSlice({
	name: "addedSafes",
	initialState,
	reducers: {
		migrate: (state, action) => {
			// Don't migrate if there's data already
			if (Object.keys(state).length > 0) return state;
			// Otherwise, migrate
			return action.payload;
		},
		setAddedSafes: (_, action) => {
			return action.payload;
		},
		addOrUpdateSafe: (state, { payload }) => {
			const { chainId, address, owners, threshold } = payload.safe;
			state[chainId] ??= {};
			state[chainId][address.value] = {
				// Keep balance
				...state[chainId][address.value] ?? {},
				owners,
				threshold
			};
		},
		removeSafe: (state, { payload }) => {
			const { chainId, address } = payload;
			delete state[chainId]?.[address];
			if (Object.keys(state[chainId]).length === 0) {
				delete state[chainId];
			}
		},
		pinSafe: (state, { payload }) => {
			const { chainId, address } = payload;
			state[chainId] ??= {};
			state[chainId][address] = state[chainId][address] ?? {};
		},
		unpinSafe: (state, { payload }) => {
			const { chainId, address } = payload;
			delete state[chainId]?.[address];
			if (state[chainId] && Object.keys(state[chainId]).length === 0) {
				delete state[chainId];
			}
		}
	}
});
export const { addOrUpdateSafe, removeSafe, pinSafe, unpinSafe } = addedSafesSlice.actions;
export const selectAllAddedSafes = (state) => {
	return state[addedSafesSlice.name];
};
export const selectAddedSafes = createSelector([selectAllAddedSafes, (_, chainId) => chainId], (allAddedSafes, chainId) => {
	return allAddedSafes?.[chainId];
});
