import { isHexString, toUtf8String } from "../../stubs/ethers.js";
import { SafeAppAccessPolicyTypes, SafeAppFeatures } from "../../@safe-global/store/gateway/types.js";
import { validateAddress } from "../../@safe-global/utils/utils/validation.js";
import { SafeAppsTag } from "../../config/constants.js";
const validateTransaction = (t) => {
	if (!["string", "number"].includes(typeof t.value)) {
		return false;
	}
	if (typeof t.value === "string" && !/^(0x)?[0-9a-f]+$/i.test(t.value)) {
		return false;
	}
	const isAddressValid = validateAddress(t.to) === undefined;
	return isAddressValid && !!t.data && typeof t.data === "string";
};
export const isTxValid = (txs) => txs.length > 0 && txs.every((t) => validateTransaction(t));
/**
* If message is a hex value and is Utf8 encoded string we decode it, else we return the raw message
* @param {string} message raw input message
* @returns {string}
*/
export const getDecodedMessage = (message) => {
	if (isHexString(message)) {
		// If is a hex string we try to extract a message
		try {
			return toUtf8String(message);
		} catch (e) {}
	}
	return message;
};
export const getLegacyChainName = (chainName, chainId) => {
	let network = chainName;
	switch (chainId) {
		case "1":
			network = "MAINNET";
			break;
		case "100": network = "XDAI";
	}
	return network;
};
export const getEmptySafeApp = (url = "", appData) => {
	return {
		id: Math.round(Math.random() * 1e9 + 1e6),
		url,
		name: "unknown",
		iconUrl: "/images/apps/apps-icon.svg",
		description: "",
		chainIds: [],
		accessControl: { type: SafeAppAccessPolicyTypes.NoRestrictions },
		tags: [],
		features: [],
		developerWebsite: "",
		socialProfiles: [],
		featured: false,
		...appData,
		safeAppsPermissions: []
	};
};
export const getOrigin = (url) => {
	if (!url) return "";
	const { origin } = new URL(url);
	return origin;
};
export const isOptimizedForBatchTransactions = (safeApp) => safeApp.features?.includes(SafeAppFeatures.BATCHED_TRANSACTIONS);
// some categories are used internally and we dont want to display them in the UI
export const filterInternalCategories = (categories) => {
	const internalCategories = Object.values(SafeAppsTag);
	return categories.filter((tag) => !internalCategories.some((internalCategory) => tag === internalCategory));
};
// Get unique tags from all apps
export const getUniqueTags = (apps) => {
	// Get the list of categories from the safeAppsList
	const tags = apps.reduce((result, app) => {
		app.tags.forEach((tag) => result.add(tag));
		return result;
	}, new Set());
	// Filter out internal tags
	const filteredTags = filterInternalCategories(Array.from(tags));
	// Sort alphabetically
	return filteredTags.sort();
};
