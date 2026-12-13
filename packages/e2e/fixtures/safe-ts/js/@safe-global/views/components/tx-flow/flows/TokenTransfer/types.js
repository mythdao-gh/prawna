export let TokenTransferType = /* @__PURE__ */ function(TokenTransferType) {
	TokenTransferType["multiSig"] = "multiSig";
	TokenTransferType["spendingLimit"] = "spendingLimit";
	return TokenTransferType;
}({});
export let TokenAmountFields = /* @__PURE__ */ function(TokenAmountFields) {
	TokenAmountFields["tokenAddress"] = "tokenAddress";
	TokenAmountFields["amount"] = "amount";
	return TokenAmountFields;
}({});
var Fields = /* @__PURE__ */ function(Fields) {
	Fields["recipient"] = "recipient";
	return Fields;
}(Fields || {});
export const TokenTransferFields = {
	...Fields,
	...TokenAmountFields
};
export let MultiTransfersFields = /* @__PURE__ */ function(MultiTransfersFields) {
	MultiTransfersFields["recipients"] = "recipients";
	MultiTransfersFields["type"] = "type";
	return MultiTransfersFields;
}({});
export const MultiTokenTransferFields = { ...MultiTransfersFields };
