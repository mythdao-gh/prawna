import { createSelector, createSlice } from "../stubs/@reduxjs__toolkit.js";
import { sameAddress } from "../@safe-global/utils/utils/addresses.js";
import { selectChainIdAndSafeAddress } from "./common.js";
export let PendingStatus = /* @__PURE__ */ function(PendingStatus) {
	PendingStatus["SIGNING"] = "SIGNING";
	PendingStatus["NESTED_SIGNING"] = "NESTED_SIGNING";
	PendingStatus["SUBMITTING"] = "SUBMITTING";
	PendingStatus["PROCESSING"] = "PROCESSING";
	PendingStatus["RELAYING"] = "RELAYING";
	PendingStatus["INDEXING"] = "INDEXING";
	return PendingStatus;
}({});
export let PendingTxType = /* @__PURE__ */ function(PendingTxType) {
	PendingTxType["CUSTOM_TX"] = "CUSTOM";
	PendingTxType["SAFE_TX"] = "SAFE_TX";
	return PendingTxType;
}({});
const initialState = {};
export const pendingTxsSlice = createSlice({
	name: "pendingTxs",
	initialState,
	reducers: {
		setPendingTx: (state, action) => {
			const { txId, ...pendingTx } = action.payload;
			state[txId] = pendingTx;
		},
		clearPendingTx: (state, action) => {
			delete state[action.payload.txId];
		}
	}
});
export const { setPendingTx, clearPendingTx } = pendingTxsSlice.actions;
export const selectPendingTxs = (state) => {
	return state[pendingTxsSlice.name];
};
export const selectPendingTxById = createSelector([selectPendingTxs, (_, txId) => txId], (pendingTxs, txId) => pendingTxs[txId]);
export const selectPendingTxIdsBySafe = createSelector([selectPendingTxs, selectChainIdAndSafeAddress], (pendingTxs, [chainId, safeAddress]) => {
	return Object.keys(pendingTxs).filter((id) => pendingTxs[id].chainId === chainId && sameAddress(pendingTxs[id].safeAddress, safeAddress));
});
