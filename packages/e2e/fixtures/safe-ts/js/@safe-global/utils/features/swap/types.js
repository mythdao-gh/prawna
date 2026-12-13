// Jest tests fail if TradeType is imported from widget-lib, so  we duplicate them here
export let TradeType = /* @__PURE__ */ function(TradeType) {
	TradeType["SWAP"] = "swap";
	TradeType["LIMIT"] = "limit";
	/**
	* Currently it means only TWAP orders.
	* But in the future it can be extended to support other order types.
	*/
	TradeType["ADVANCED"] = "advanced";
	return TradeType;
}({});
export let UiOrderType = /* @__PURE__ */ function(UiOrderType) {
	UiOrderType["SWAP"] = "SWAP";
	UiOrderType["LIMIT"] = "LIMIT";
	UiOrderType["TWAP"] = "TWAP";
	return UiOrderType;
}({});
