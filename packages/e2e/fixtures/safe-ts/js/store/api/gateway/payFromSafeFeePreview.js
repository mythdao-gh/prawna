import { GATEWAY_URL } from "../../../config/gateway.js";
import { asError } from "../../../@safe-global/utils/services/exceptions/utils.js";
import { isFeeCollector } from "../../../features/fee-payment/public/constants.js";
// prettier-ignore
const SUPPORTED_FIAT_CODES = new Set("USD AED ARS AUD BDT BHD BMD BRL CAD CHF CLP CNY CZK DKK EUR GBP GEL HKD HUF IDR ILS INR JPY KRW KWD LKR MMK MXN MYR NGN NOK NZD PHP PKR PLN RUB SAR SEK SGD THB TRY TWD UAH VEF VND ZAR BTC ETH".split(" "));
/**
* The CGW only accepts ISO 4217 fiat codes. The user's display currency may be
* a non-fiat (e.g. ETH/BTC) — fall back to USD when unsupported.
*/
export const toSupportedFiatCode = (currency) => {
	const upper = (currency ?? "").toUpperCase();
	return SUPPORTED_FIAT_CODES.has(upper) ? upper : "USD";
};
const isFeePreviewResponse = (value) => typeof value === "object" && value !== null && "txData" in value && "relayCost" in value;
export const payFromSafeFeePreviewEndpoints = (builder) => ({ getPayFromSafeFeePreview: builder.query({ async queryFn({ chainId, safeAddress, tx }) {
	try {
		const response = await fetch(`${GATEWAY_URL}/v1/chains/${chainId}/fees/${safeAddress}/preview`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				...tx,
				nonce: String(tx.nonce)
			})
		});
		if (!response.ok) {
			return { error: new Error(`Fee preview failed with status ${response.status}`) };
		}
		const body = await response.json();
		if (!isFeePreviewResponse(body)) {
			return { error: new Error("Fee preview response did not match expected shape") };
		}
		if (!isFeeCollector(body.txData.refundReceiver)) {
			return { error: new Error(`Fee preview returned an untrusted refundReceiver ${body.txData.refundReceiver}`) };
		}
		return { data: body };
	} catch (error) {
		return { error: asError(error) };
	}
} }) });
