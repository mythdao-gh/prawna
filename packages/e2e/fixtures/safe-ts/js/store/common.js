import { createSelector, createSlice } from "../stubs/@reduxjs__toolkit.js";
export const makeLoadableSlice = (name, data) => {
	const initialState = {
		data,
		loaded: false,
		loading: false
	};
	const slice = createSlice({
		name,
		initialState,
		reducers: { set: (_, { payload }) => ({
			...payload,
			data: payload.data ?? initialState.data,
			loaded: payload.data !== undefined
		}) }
	});
	const selector = (state) => state[name];
	return {
		slice,
		selector
	};
};
// Memoized selector for chainId and safeAddress
export const selectChainIdAndSafeAddress = createSelector([(_, chainId) => chainId, (_, _chainId, safeAddress) => safeAddress], (chainId, safeAddress) => [chainId, safeAddress]);
