import { createSelector, createSlice } from "../../../../stubs/@reduxjs__toolkit.js";
import { selectChainIdAndSafeAddress } from "../../../../store/common.js";
const initialState = {};
export const batchSlice = createSlice({
	name: "batch",
	initialState,
	reducers: {
		// Add a tx to the batch
		addTx: (state, action) => {
			const { chainId, safeAddress, txData } = action.payload;
			state[chainId] = state[chainId] || {};
			state[chainId][safeAddress] = state[chainId][safeAddress] || [];
			state[chainId][safeAddress].push({
				id: Math.random().toString(36).slice(2),
				timestamp: Date.now(),
				txData
			});
		},
		// Remove a tx to the batch by txId
		removeTx: (state, action) => {
			const { chainId, safeAddress, id } = action.payload;
			state[chainId] = state[chainId] || {};
			state[chainId][safeAddress] = state[chainId][safeAddress] || [];
			state[chainId][safeAddress] = state[chainId][safeAddress].filter((item) => item.id !== id);
		}
	}
});
export const { addTx, removeTx } = batchSlice.actions;
const selectAllBatches = (state) => {
	return state[batchSlice.name] || initialState;
};
export const selectBatchBySafe = createSelector([selectAllBatches, selectChainIdAndSafeAddress], (allBatches, [chainId, safeAddress]) => {
	return allBatches[chainId]?.[safeAddress] || [];
});
