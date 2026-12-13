import uniqBy from "../../../../../../stubs/lodash.js";
import { checksumAddress } from "../../../../../../@safe-global/utils/utils/addresses.js";
import { shortenAddress } from "../../../../../../@safe-global/utils/utils/formatters.js";
import { getAllowlistPairKeys } from "../../../../../policy-guard/public/services/allowlistPairs.js";
import { createAllowlistEntry } from "../types.js";
export const toAllowlistRules = (entries) => entries.map(({ token, recipients }) => ({
	tokenAddress: token.address,
	recipients: recipients.map(({ account }) => account)
}));
/** One card per live token, holding that token's own recipients. */
export const toAllowlistEditValues = (entries) => ({ entries: entries.map(({ token, recipients }) => createAllowlistEntry({
	address: token.address,
	symbol: token.symbol || shortenAddress(token.address),
	logoUri: token.logoUri ?? undefined
}, uniqBy(recipients.map(({ account }) => account), (address) => address.toLowerCase()).map((address) => ({ address: checksumAddress(address) })))) });
/** Whether the token-recipient pairs differ, ignoring case. */
export const hasAllowlistChanges = (baseline, desired) => {
	const before = getAllowlistPairKeys(baseline);
	const after = getAllowlistPairKeys(desired);
	return before.size !== after.size || [...after].some((key) => !before.has(key));
};
export const markAllowlistChanges = (current, previous, keyOf) => {
	const previousKeys = new Set(previous.map(keyOf));
	const currentKeys = new Set(current.map(keyOf));
	return [...current.map((item) => previousKeys.has(keyOf(item)) ? item : {
		...item,
		change: "added"
	}), ...previous.filter((item) => !currentKeys.has(keyOf(item))).map((item) => ({
		...item,
		change: "removed"
	}))];
};
