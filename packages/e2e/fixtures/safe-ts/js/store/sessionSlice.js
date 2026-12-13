import { createSelector, createSlice } from "../stubs/@reduxjs__toolkit.js";
const initialState = {
	lastChainId: "",
	lastSafeAddress: {}
};
export const sessionSlice = createSlice({
	name: "session",
	initialState,
	reducers: {
		setLastChainId: (state, action) => {
			state.lastChainId = action.payload;
		},
		setLastSafeAddress: (state, action) => {
			const { chainId, safeAddress } = action.payload;
			state.lastSafeAddress[chainId] = safeAddress;
		}
	}
});
export const { setLastChainId, setLastSafeAddress } = sessionSlice.actions;
export const selectSession = (state) => {
	return state[sessionSlice.name];
};
export const selectLastSafeAddress = createSelector([selectSession, (_, chainId) => chainId], (session, chainId) => {
	return session.lastSafeAddress[chainId];
});
