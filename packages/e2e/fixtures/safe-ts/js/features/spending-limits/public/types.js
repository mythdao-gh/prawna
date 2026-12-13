import { TokenAmountFields } from "../../../@safe-global/views/components/tx-flow/flows/TokenTransfer/types.js";
// Form fields for creating spending limits
var SpendingLimitFormFields = /* @__PURE__ */ function(SpendingLimitFormFields) {
	SpendingLimitFormFields["beneficiary"] = "beneficiary";
	SpendingLimitFormFields["resetTime"] = "resetTime";
	return SpendingLimitFormFields;
}(SpendingLimitFormFields || {});
export const SpendingLimitFields = {
	...SpendingLimitFormFields,
	...TokenAmountFields
};
