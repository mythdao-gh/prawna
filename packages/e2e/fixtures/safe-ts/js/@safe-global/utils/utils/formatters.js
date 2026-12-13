import { formatUnits, isAddress, parseUnits } from "../../../stubs/ethers.js";
import { formatAmount, formatAmountPrecise } from "./formatNumber.js";
import { formatDuration, intervalToDuration } from "../../../stubs/date-fns.js";
const GWEI = "gwei";
export const _removeTrailingZeros = (value) => {
	// Match `.000` or `.01000`
	return value.replace(/\.0+$/, "").replace(/(\..*?)0+$/, "$1");
};
/**
* Converts value to raw, specified decimal precision
* @param value value in unspecified unit
* @param decimals decimals of the specified value or unit name
* @returns value at specified decimals, i.e. 0.000000000000000001
*/
export const safeFormatUnits = (value, decimals) => {
	decimals = decimals ?? GWEI;
	try {
		const formattedAmount = formatUnits(value, decimals);
		// ethers' `formatFixed` doesn't remove trailing 0s and using `parseFloat` can return exponentials
		return _removeTrailingZeros(formattedAmount);
	} catch (err) {
		console.error("Error formatting units", err);
		return "";
	}
};
/**
* Converts value to formatted (https://github.com/5afe/safe/wiki/How-to-format-amounts), specified decimal precision
* @param value value in unspecified unit
* @param decimals decimals of the specified value or unit name
* @returns value at specified decimals, formatted, i.e. -< 0.00001
*/
export const formatVisualAmount = (value, decimals, precision) => {
	const amount = safeFormatUnits(value, decimals ?? GWEI);
	return precision !== undefined ? formatAmountPrecise(amount, precision) : formatAmount(amount);
};
export const safeParseUnits = (value, decimals) => {
	try {
		return parseUnits(value, decimals ?? GWEI);
	} catch (err) {
		console.error("Error parsing units", err);
		return;
	}
};
export const asAddress = (value) => {
	if (!isAddress(value)) {
		throw new Error(`Invalid address: ${value}`);
	}
	return value;
};
export const shortenAddress = (address, length = 4) => {
	if (!address) {
		return "";
	}
	return `${address.slice(0, length + 2)}...${address.slice(-length)}`;
};
export const shortenText = (text, length = 10, separator = "…") => {
	return `${text.slice(0, length)}${separator}`;
};
export const dateString = (date) => {
	const formatterOptions = {
		month: "numeric",
		day: "numeric",
		year: "numeric",
		hour: "numeric",
		minute: "numeric",
		second: "numeric"
	};
	return new Intl.DateTimeFormat(undefined, formatterOptions).format(new Date(date));
};
export const camelCaseToSpaces = (str) => {
	return str.replace(/[a-z0-9](?=[A-Z])/g, (str) => str + " ");
};
export const ellipsis = (str, length) => {
	return str.length > length ? `${str.slice(0, length)}...` : str;
};
export const capitalize = (str) => {
	return str.slice(0, 1).toUpperCase() + str.slice(1);
};
// Format the error message
export const formatError = (error) => {
	let { reason } = error;
	if (!reason) return "";
	if (!reason.endsWith(".")) reason += ".";
	return ` ${capitalize(reason)}`;
};
export const formatDurationFromMilliseconds = (seconds, format = ["hours", "minutes"]) => {
	const duration = intervalToDuration({
		start: 0,
		end: seconds
	});
	return formatDuration(duration, { format });
};
export const maybePlural = (quantity) => {
	quantity = Array.isArray(quantity) ? quantity.length : quantity;
	return quantity === 1 ? "" : "s";
};
export const formatPercentage = (value, hideFractions) => {
	const fraction = hideFractions ? 0 : 2;
	return new Intl.NumberFormat(undefined, {
		style: "percent",
		maximumFractionDigits: fraction,
		signDisplay: "never",
		minimumFractionDigits: fraction
	}).format(value);
};
