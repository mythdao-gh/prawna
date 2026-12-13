import { formatVisualAmount } from "../../../../../../@safe-global/utils/utils/formatters.js";
export const LOADING = { kind: "loading" };
export const UNAVAILABLE = { kind: "unavailable" };
export const toParty = ({ value, name, logoUri }) => ({
	address: value,
	name: name ?? undefined,
	logoUri: logoUri ?? undefined
});
export const partyValue = (address) => ({
	kind: "party",
	party: toParty(address)
});
export const text = (value, tone) => ({
	kind: "text",
	text: value,
	tone
});
/** "1.5 USDC" from a raw amount */
export const formatTokenAmount = (value, token) => `${formatVisualAmount(value, token.decimals)} ${token.symbol}`;
export const tokenValue = (value, token, detail) => ({
	kind: "token",
	amount: formatTokenAmount(value, token),
	logoUri: token.logoUri ?? undefined,
	detail
});
/** A native value as a row shows it: "0 ETH" only for a real zero, unavailable when the amount or currency is unknown */
export const nativeValue = (value, native) => {
	if (!native || !value) return UNAVAILABLE;
	try {
		BigInt(value);
	} catch {
		return UNAVAILABLE;
	}
	return text(`${formatVisualAmount(value, native.decimals)} ${native.symbol}`);
};
/** A native value, or undefined when it is zero or the chain's currency is unknown */
export const formatNativeValue = (value, native) => {
	if (!value || !native) return undefined;
	try {
		if (BigInt(value) === 0n) return undefined;
	} catch {
		return undefined;
	}
	return `${formatVisualAmount(value, native.decimals)} ${native.symbol}`;
};
