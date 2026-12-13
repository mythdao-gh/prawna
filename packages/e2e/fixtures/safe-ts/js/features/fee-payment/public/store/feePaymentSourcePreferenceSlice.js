import { createSlice } from "../../../../stubs/@reduxjs__toolkit.js";
const initialState = {};
export const feePaymentSourcePreferenceSlice = createSlice({
	name: "feePaymentSourcePreference",
	initialState,
	reducers: { setFeePaymentSourcePreference: (state, { payload }) => {
		state[payload.signerAddress.toLowerCase()] = payload.source;
	} }
});
export const { setFeePaymentSourcePreference } = feePaymentSourcePreferenceSlice.actions;
export const selectFeePaymentSourcePreference = (state, signerAddress) => {
	if (!signerAddress) return undefined;
	return state[feePaymentSourcePreferenceSlice.name][signerAddress.toLowerCase()];
};
