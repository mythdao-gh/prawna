export const GAS_PAYMENT_OPTIONS = [
	"NO_FEE_CAMPAIGN",
	"FREE_DAILY_LIMIT",
	"SUBSCRIPTION",
	"PAY_FROM_SAFE"
];
/** Known entries in canonical order; anything else is dropped. */
export const parseGasPaymentOptions = (value) => {
	if (!Array.isArray(value)) return [];
	return GAS_PAYMENT_OPTIONS.filter((option) => value.includes(option));
};
export const getGasPaymentOptions = (chain) => parseGasPaymentOptions(chain?.relayer?.gasPaymentOptions);
