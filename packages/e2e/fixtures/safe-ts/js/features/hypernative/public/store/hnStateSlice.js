import { createSelector, createSlice } from "../../../../stubs/@reduxjs__toolkit.js";
const initialState = {};
const defaultSafeState = {
	bannerDismissed: false,
	formCompleted: false,
	pendingBannerDismissed: false,
	bannerEligibilityTracked: false
};
const ensureStateExists = (state, key) => {
	if (!state[key]) {
		state[key] = { ...defaultSafeState };
	}
};
export const hnStateSlice = createSlice({
	name: "hnState",
	initialState,
	reducers: {
		setBannerDismissed: (state, { payload }) => {
			const { chainId, safeAddress, dismissed } = payload;
			const key = `${chainId}:${safeAddress}`;
			ensureStateExists(state, key);
			state[key].bannerDismissed = dismissed;
		},
		setFormCompleted: (state, { payload }) => {
			const { chainId, safeAddress, completed } = payload;
			const key = `${chainId}:${safeAddress}`;
			ensureStateExists(state, key);
			state[key].formCompleted = completed;
		},
		setPendingBannerDismissed: (state, { payload }) => {
			const { chainId, safeAddress, dismissed } = payload;
			const key = `${chainId}:${safeAddress}`;
			ensureStateExists(state, key);
			state[key].pendingBannerDismissed = dismissed;
		},
		setBannerEligibilityTracked: (state, { payload }) => {
			const { chainId, safeAddress, tracked } = payload;
			const key = `${chainId}:${safeAddress}`;
			ensureStateExists(state, key);
			state[key].bannerEligibilityTracked = tracked;
		}
	}
});
export const { setBannerDismissed, setFormCompleted, setPendingBannerDismissed, setBannerEligibilityTracked } = hnStateSlice.actions;
export const selectHnState = (state) => state[hnStateSlice.name] || initialState;
export const selectSafeHnState = createSelector([
	selectHnState,
	(_, chainId) => chainId,
	(_, __, safeAddress) => safeAddress
], (hnState, chainId, safeAddress) => {
	const key = `${chainId}:${safeAddress}`;
	return hnState[key];
});
