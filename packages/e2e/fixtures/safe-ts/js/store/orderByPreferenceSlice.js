import { createSlice } from "../stubs/@reduxjs__toolkit.js";
export let OrderByOption = /* @__PURE__ */ function(OrderByOption) {
	OrderByOption["NAME"] = "name";
	OrderByOption["LAST_VISITED"] = "lastVisited";
	OrderByOption["MANUAL"] = "manual";
	return OrderByOption;
}({});
// Bump to force every user back to the default order once (see _hydrationReducer).
// WA-2567 set the default to A→Z; this resets users still on the previous default.
export const ORDER_BY_RESET_VERSION = 1;
/** Ordering scope for the trusted (pinned) accounts list — shared across every trusted surface. */
export const TRUSTED_ORDER_SCOPE = "trusted";
/** Ordering scope for a single space's accounts list. Each space keeps its own custom order. */
export const getSpaceOrderScope = (spaceId) => `space:${spaceId}`;
const initialState = {
	orderBy: OrderByOption.NAME,
	manualOrder: {}
};
export const orderByPreferenceSlice = createSlice({
	name: "orderByPreference",
	initialState,
	reducers: {
		setOrderByPreference: (state, { payload }) => {
			state.orderBy = payload.orderBy;
		},
		setManualOrder: (state, { payload }) => {
			const { scope, order } = payload;
			if (!state.manualOrder) state.manualOrder = {};
			state.manualOrder[scope] = order.map((address) => address.toLowerCase());
		}
	}
});
export const { setOrderByPreference, setManualOrder } = orderByPreferenceSlice.actions;
export const selectOrderByPreference = (state) => {
	return state[orderByPreferenceSlice.name] || initialState;
};
export const selectManualOrder = (state, scope) => {
	return (state[orderByPreferenceSlice.name] || initialState).manualOrder?.[scope];
};
