import { parseGasPaymentOptions } from "../utils/gasPaymentOptions.js";
export const GAS_PAYMENT_OPTION_UNAVAILABLE_CODE = "GAS_PAYMENT_OPTION_UNAVAILABLE";
export const REFUNDING_TRANSACTION_REASON = "REFUNDING_TRANSACTION";
const UNAVAILABLE_REASONS = [
	"NOT_LISTED",
	"NO_RELAYER",
	"NOT_A_WORKSPACE_SAFE",
	REFUNDING_TRANSACTION_REASON
];
const isUnavailableReason = (reason) => UNAVAILABLE_REASONS.includes(reason);
/** The CGW's HTTP 409: the requested gas payment option cannot pay for this transaction. */
export class GasPaymentOptionUnavailableError extends Error {
	requested;
	reason;
	available;
	constructor(requested, reason, available, message) {
		super(message);
		this.requested = requested;
		this.reason = reason;
		this.available = available;
		this.name = "GasPaymentOptionUnavailableError";
	}
}
/** The chain route's HTTP 429: the daily or campaign quota is spent. */
export class RelayLimitReachedError extends Error {
	constructor(message) {
		super(message);
		this.name = "RelayLimitReachedError";
	}
}
/** The chain route's 403 `No relayer defined`: the chain lists no free option (stale config on the client). */
export class RelayerUnavailableError extends Error {
	constructor(message) {
		super(message);
		this.name = "RelayerUnavailableError";
	}
}
const getErrorBody = (thrown) => {
	if (typeof thrown !== "object" || thrown === null || !("data" in thrown)) return undefined;
	const { status, data } = thrown;
	if (typeof data !== "object" || data === null) return undefined;
	return {
		status,
		data
	};
};
const getMessage = (data, fallback) => typeof data.message === "string" ? data.message : fallback;
export const getGasPaymentOptionUnavailableError = (thrown) => {
	const body = getErrorBody(thrown);
	if (body?.data.code !== GAS_PAYMENT_OPTION_UNAVAILABLE_CODE) return undefined;
	const { requested, reason, available } = body.data;
	return new GasPaymentOptionUnavailableError(parseGasPaymentOptions([requested])[0] ?? null, isUnavailableReason(reason) ? reason : "UNKNOWN", parseGasPaymentOptions(available), getMessage(body.data, "Gas payment option unavailable"));
};
export const getRelayLimitReachedError = (thrown) => {
	const body = getErrorBody(thrown);
	if (body?.status !== 429) return undefined;
	return new RelayLimitReachedError(getMessage(body.data, "Relay limit reached"));
};
export const getRelayerUnavailableError = (thrown) => {
	const body = getErrorBody(thrown);
	if (body?.status !== 403) return undefined;
	return new RelayerUnavailableError(getMessage(body.data, "No relayer defined"));
};
