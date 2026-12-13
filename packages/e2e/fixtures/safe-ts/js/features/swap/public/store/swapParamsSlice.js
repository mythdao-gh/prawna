import { createSlice } from "../../../../stubs/@reduxjs__toolkit.js";
import { UiOrderTypeToOrderType } from "../utils.js";
import { TradeType } from "../../../../@safe-global/utils/features/swap/types.js";
const initialState = { tradeType: TradeType.SWAP };
export const swapParamsSlice = createSlice({
	name: "swapParams",
	initialState,
	reducers: { setSwapParams: (_, action) => {
		return { tradeType: UiOrderTypeToOrderType(action.payload.tradeType) };
	} }
});
export const { setSwapParams } = swapParamsSlice.actions;
export const selectSwapParams = (state) => state[swapParamsSlice.name];
