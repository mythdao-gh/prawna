import { sameAddress } from "../../../../../@safe-global/utils/utils/addresses.js";
import { getAllowlistRecipients } from "../../../../../@safe-global/views/features/spaces/components/Policies/utils/allowlistRecipients.js";
import { toAllowlistRules } from "../RecipientAllowlistFlow/utils/allowlistEdit.js";
import { toAllowlistRuleDisplays } from "../RecipientAllowlistFlow/utils/allowlistDisplay.js";
const namedEntries = ({ entries, baseline = [] }) => [...entries, ...baseline];
/** Every recipient a row names: the ones after its change, then the ones the change takes away. */
export const getAllowlistRowRecipients = (data) => getAllowlistRecipients({ entries: namedEntries(data) });
/**
* One island per token with its recipients, the native asset included. On the row of a change, each token and
* recipient it adds or removes is marked against the rules in force. `names` are keyed by address, in any casing.
*/
export const toAllowlistIslands = (data, names) => {
	const known = namedEntries(data);
	const toToken = (address) => {
		const token = known.find((entry) => sameAddress(entry.token.address, address))?.token;
		return {
			address,
			symbol: token?.symbol ?? address,
			logoUri: token?.logoUri ?? undefined
		};
	};
	const toRecipient = (address) => {
		const name = Object.entries(names ?? {}).find(([key]) => sameAddress(key, address))?.[1];
		return {
			address,
			name,
			isInAddressBook: !!name
		};
	};
	return toAllowlistRuleDisplays(toAllowlistRules(data.entries), data.baseline && toAllowlistRules(data.baseline), {
		toToken,
		toRecipient
	});
};
