import { sameAddress } from "../../../../../../@safe-global/utils/utils/addresses.js";
import { shortenAddress } from "../../../../../../@safe-global/utils/utils/formatters.js";
import { getAllowlistAccountLabel } from "../../../../../../@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants.js";
import { chainLabel } from "../../SafeAccountSelector/utils.js";
import { spenderDisplayName } from "../../SpendingLimitFlow/Summary/describePolicy.js";
import { findTokenOption, tokenOptionLabel } from "../../../../../../utils/tokenOptions.js";
import { getAllRecipients } from "./allowlistForm.js";
import { markAllowlistChanges } from "./allowlistEdit.js";
export const getAllowlistSafeLabel = (safe) => getAllowlistAccountLabel(spenderDisplayName(safe), chainLabel(safe));
/** `known` names tokens missing from `options`, such as a live token the Safe no longer holds. */
export const toAllowlistTokens = (addresses, options, known = []) => addresses.map((address) => {
	const option = findTokenOption(options, address);
	if (option) return {
		address,
		symbol: tokenOptionLabel(option),
		logoUri: option.logoUri
	};
	const knownToken = known.find((token) => sameAddress(token.address, address));
	return {
		address,
		symbol: knownToken?.symbol ?? shortenAddress(address),
		logoUri: knownToken?.logoUri
	};
});
/** `resolveName` returns the address-book name under the user's source setting, or `''`. */
export const toAllowlistRecipients = (values, resolveName) => getAllRecipients(values).map(({ address, name, fromAddressBook }) => {
	const bookName = resolveName(address);
	return {
		address,
		name: name || bookName || undefined,
		isInAddressBook: Boolean(fromAddressBook || bookName)
	};
});
const byAddress = ({ address }) => address.toLowerCase();
/**
* One entry per token. With `baseline`, the rules in force, each token-recipient pair the edit adds or removes is
* marked, and a token the edit removes follows the kept ones with every recipient it had.
*/
export const toAllowlistRuleDisplays = (rules, baseline, { toToken, toRecipient }) => {
	const findLive = (tokenAddress) => baseline?.find((rule) => sameAddress(rule.tokenAddress, tokenAddress));
	const current = rules.map(({ tokenAddress, recipients }) => {
		const shown = recipients.map(toRecipient);
		if (!baseline) return {
			token: toToken(tokenAddress),
			recipients: shown
		};
		const live = findLive(tokenAddress);
		return {
			token: live ? toToken(tokenAddress) : {
				...toToken(tokenAddress),
				change: "added"
			},
			recipients: markAllowlistChanges(shown, (live?.recipients ?? []).map(toRecipient), byAddress)
		};
	});
	const removed = (baseline ?? []).filter((live) => !rules.some((rule) => sameAddress(rule.tokenAddress, live.tokenAddress))).map((live) => ({
		token: {
			...toToken(live.tokenAddress),
			change: "removed"
		},
		recipients: live.recipients.map((address) => ({
			...toRecipient(address),
			change: "removed"
		}))
	}));
	return [...current, ...removed];
};
