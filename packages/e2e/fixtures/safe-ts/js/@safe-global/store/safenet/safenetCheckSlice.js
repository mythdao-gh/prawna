import { createSlice } from "../../../stubs/@reduxjs__toolkit.js";
/**
* The key both the session pin and the query cache entry live under. A
* `safeTxHash` is not an identity on its own: Safe <=1.2.0 leaves the chain id
* out of its EIP-712 domain, so one hash can name a check on two chains, and a
* pin keyed by hash alone would show chain A's verdict for chain B's view.
*/
export const checkKey = ({ chainId, safeAddress, safeTxHash }) => `${chainId}:${safeAddress.toLowerCase()}:${safeTxHash}`;
export const safenetCheckInitialState = {
	pinned: {},
	requested: {}
};
export const safenetCheckSlice = createSlice({
	name: "safenetChecks",
	initialState: safenetCheckInitialState,
	reducers: {
		pinVerdict: (state, action) => {
			const { status, atBlock, verification } = action.payload;
			state.pinned[checkKey(action.payload)] = {
				status,
				atBlock,
				verification
			};
		},
		recordCheckRequest: (state, action) => {
			state.requested[checkKey(action.payload)] = action.payload.requestedAtMs;
		}
	}
});
export const { pinVerdict, recordCheckRequest } = safenetCheckSlice.actions;
export const selectPinnedVerdict = (state, identity) => state[safenetCheckSlice.name].pinned[checkKey(identity)];
export const selectCheckRequestedAtMs = (state, identity) => state[safenetCheckSlice.name].requested[checkKey(identity)];
