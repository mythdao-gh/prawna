import { formatUnits, id } from "../../../stubs/ethers.js";
import { APPROVAL_SIGNATURE_HASH } from "../../../@safe-global/utils/components/tx/ApprovalEditor/utils/approvals.js";
import { TradeType, UiOrderType } from "../../../@safe-global/utils/features/swap/types.js";
import { LIMIT_ORDER_TITLE, SWAP_ORDER_TITLE, TWAP_ORDER_TITLE } from "./constants.js";
export let OrderKind = /* @__PURE__ */ function(OrderKind) {
	OrderKind["SELL"] = "sell";
	OrderKind["BUY"] = "buy";
	return OrderKind;
}({});
function calculateDifference(amountA, amountB, decimals) {
	return asDecimal(BigInt(amountA), decimals) - asDecimal(BigInt(amountB), decimals);
}
function asDecimal(amount, decimals) {
	return Number(formatUnits(amount, decimals));
}
export const TWAP_FALLBACK_HANDLER = "0x2f55e8b20D0B9FEFA187AA7d00B6Cbe563605bF5";
// https://github.com/cowprotocol/composable-cow/blob/main/networks.json
export const TWAP_FALLBACK_HANDLER_NETWORKS = [
	"1",
	"100",
	"137",
	"11155111",
	"8453",
	"42161",
	"43114",
	"232",
	"59144",
	"9745",
	"57073",
	"4663"
];
export const getExecutionPrice = (order) => {
	const { executedSellAmount, executedBuyAmount, buyToken, sellToken } = order;
	const ratio = calculateRatio({
		amount: executedSellAmount || "0",
		decimals: sellToken.decimals
	}, {
		amount: executedBuyAmount || "0",
		decimals: buyToken.decimals
	});
	return ratio;
};
export const getLimitPrice = (order) => {
	const { sellAmount, buyAmount, buyToken, sellToken } = order;
	const ratio = calculateRatio({
		amount: sellAmount,
		decimals: sellToken.decimals
	}, {
		amount: buyAmount,
		decimals: buyToken.decimals
	});
	return ratio;
};
const calculateRatio = (a, b) => {
	if (BigInt(b.amount) === 0n) {
		return 0;
	}
	return asDecimal(BigInt(a.amount), a.decimals) / asDecimal(BigInt(b.amount), b.decimals);
};
export const getSurplusPrice = (order) => {
	const { kind, executedSellAmount, sellAmount, sellToken, executedBuyAmount, buyAmount, buyToken } = order;
	if (kind === OrderKind.BUY) {
		return calculateDifference(sellAmount, executedSellAmount || "", sellToken.decimals);
	} else if (kind === OrderKind.SELL) {
		return calculateDifference(executedBuyAmount || "", buyAmount, buyToken.decimals);
	} else {
		return 0;
	}
};
export const getPartiallyFilledSurplus = (order) => {
	if (order.kind === OrderKind.BUY) {
		return getPartiallyFilledBuySurplus(order);
	} else if (order.kind === OrderKind.SELL) {
		return getPartiallyFilledSellSurplus(order);
	} else {
		return 0;
	}
};
const getPartiallyFilledBuySurplus = (order) => {
	const { executedSellAmount, sellAmount, sellToken, executedBuyAmount, buyAmount, buyToken } = order;
	const limitPrice = calculateRatio({
		amount: sellAmount,
		decimals: sellToken.decimals
	}, {
		amount: buyAmount,
		decimals: buyToken.decimals
	});
	const maximumSellAmount = asDecimal(BigInt(executedBuyAmount || 0n), buyToken.decimals) * limitPrice;
	return maximumSellAmount - asDecimal(BigInt(executedSellAmount || 0n), sellToken.decimals);
};
const getPartiallyFilledSellSurplus = (order) => {
	const { executedSellAmount, sellAmount, sellToken, executedBuyAmount, buyAmount, buyToken } = order;
	const limitPrice = calculateRatio({
		amount: buyAmount,
		decimals: buyToken.decimals
	}, {
		amount: sellAmount,
		decimals: sellToken.decimals
	});
	const minimumBuyAmount = asDecimal(BigInt(executedSellAmount || 0n), sellToken.decimals) * limitPrice;
	return asDecimal(BigInt(executedBuyAmount || 0n), buyToken.decimals) - minimumBuyAmount;
};
export const getFilledPercentage = (order) => {
	let executed;
	let total;
	if (order.kind === OrderKind.BUY) {
		executed = Number(order.executedBuyAmount);
		total = Number(order.buyAmount);
	} else if (order.kind === OrderKind.SELL) {
		executed = Number(order.executedSellAmount);
		total = Number(order.sellAmount);
	} else {
		return "0";
	}
	return (executed / total * 100).toFixed(0);
};
export const getFilledAmount = (order) => {
	if (order.kind === OrderKind.BUY) {
		return formatUnits(order.executedBuyAmount || 0n, order.buyToken.decimals);
	} else if (order.kind === OrderKind.SELL) {
		return formatUnits(order.executedSellAmount || 0n, order.sellToken.decimals);
	} else {
		return "0";
	}
};
export const getSlippageInPercent = (order) => {
	const fullAppData = order.fullAppData;
	const slippageBips = (fullAppData?.metadata?.quote)?.slippageBips || 0;
	return (Number(slippageBips) / 100).toFixed(2);
};
export const getOrderClass = (order) => {
	const fullAppData = order.fullAppData;
	const orderClass = (fullAppData?.metadata?.orderClass)?.orderClass;
	return orderClass || "market";
};
export const isOrderPartiallyFilled = (order) => {
	const executedBuyAmount = BigInt(order.executedBuyAmount || 0);
	const buyAmount = BigInt(order.buyAmount);
	const executedSellAmount = BigInt(order.executedSellAmount || 0);
	const sellAmount = BigInt(order.sellAmount);
	if (order.kind === OrderKind.BUY) {
		return executedBuyAmount !== 0n && executedBuyAmount < buyAmount;
	}
	return BigInt(executedSellAmount) !== 0n && executedSellAmount < sellAmount;
};
export const UiOrderTypeToOrderType = (orderType) => {
	switch (orderType) {
		case UiOrderType.SWAP: return TradeType.SWAP;
		case UiOrderType.LIMIT: return TradeType.LIMIT;
		case UiOrderType.TWAP: return TradeType.ADVANCED;
	}
};
/**
* Normalizes a CoW widget `ON_CHANGE_TRADE_PARAMS` payload into the local swap representation.
*
* The widget's `orderType` is CoW's `UiOrderType` (which includes members we don't model, e.g.
* `HOOKS`/`YIELD`); it is mapped to our local {@link UiOrderType} by value, falling back to `SWAP`
* for anything unrecognized. Token addresses are optional in the payload and normalized to `''`
* (the widget's "no asset" convention).
*/
export const parseCowTradeParams = (params) => ({
	uiOrderType: UiOrderType[params.orderType] ?? UiOrderType.SWAP,
	sellAsset: params.sellToken?.address ?? "",
	buyAsset: params.buyToken?.address ?? ""
});
export const isSettingTwapFallbackHandler = (decodedData) => {
	return decodedData.parameters?.some((item) => Array.isArray(item?.valueDecoded) && item.valueDecoded.some((decoded) => decoded.dataDecoded?.method === "setFallbackHandler" && decoded.dataDecoded.parameters?.some((parameter) => parameter.name === "handler" && parameter.value === TWAP_FALLBACK_HANDLER))) || false;
};
// Signature hashes for getSwapTitle
const PRE_SIGN_SIGHASH = id("setPreSignature(bytes,bool)").slice(0, 10);
const WRAP_SIGHASH = id("deposit()").slice(0, 10);
const UNWRAP_SIGHASH = id("withdraw(uint256)").slice(0, 10);
const CREATE_WITH_CONTEXT_SIGHASH = id("createWithContext((address,bytes32,bytes),address,bytes,bool)").slice(0, 10);
const CANCEL_ORDER_SIGHASH = id("invalidateOrder(bytes)").slice(0, 10);
export const getSwapTitle = (tradeType, txs) => {
	const hashToLabel = {
		[PRE_SIGN_SIGHASH]: tradeType === "limit" ? LIMIT_ORDER_TITLE : SWAP_ORDER_TITLE,
		[APPROVAL_SIGNATURE_HASH]: "Approve",
		[WRAP_SIGHASH]: "Wrap",
		[UNWRAP_SIGHASH]: "Unwrap",
		[CREATE_WITH_CONTEXT_SIGHASH]: TWAP_ORDER_TITLE,
		[CANCEL_ORDER_SIGHASH]: "Cancel Order"
	};
	const swapTitle = txs?.map((tx) => hashToLabel[tx.data.slice(0, 10)]).filter(Boolean).join(" and ");
	return swapTitle;
};
