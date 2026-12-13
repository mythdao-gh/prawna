import { shortenAddress } from "../../../../@safe-global/utils/utils/formatters.js";
import { ADDRESS_BOOK_NAME_MAX_LENGTH } from "../../../../@safe-global/utils/validation/names.js";
import { toChainInfos } from "../../utils.js";
export const safeLabel = ({ name, address }) => name || `Safe ${shortenAddress(address)}`;
export const suggestedSignerName = (safe) => {
	const suffix = ` signer ${safe.position}`;
	const label = Array.from(safeLabel(safe)).slice(0, ADDRESS_BOOK_NAME_MAX_LENGTH - suffix.length).join("").trimEnd();
	return `${label}${suffix}`;
};
const byText = (a, b) => a.localeCompare(b, undefined, { numeric: true });
const bySafeLabel = (a, b) => byText(safeLabel(a), safeLabel(b)) || a.address.toLowerCase().localeCompare(b.address.toLowerCase());
const hiddenAddresses = (workspaceItems, { pendingRequests = [], localBooks = {} }) => new Set([
	...workspaceItems.map((item) => item.address),
	...pendingRequests.map((request) => request.address),
	...Object.values(localBooks).flatMap((book) => Object.keys(book))
].map((address) => address.toLowerCase()));
export const toSuggestedContacts = (signers, workspaceItems, configs, hidden = {}) => {
	const hiddenSet = hiddenAddresses(workspaceItems, hidden);
	return signers.filter((signer) => !hiddenSet.has(signer.address.toLowerCase())).map((signer) => {
		const safes = [...signer.safes].sort(bySafeLabel);
		return {
			address: signer.address,
			chains: toChainInfos(signer.chainIds, configs),
			suggestedName: suggestedSignerName(safes[0]),
			reason: {
				kind: "signer",
				safes: safes.map(safeLabel)
			}
		};
	}).sort((a, b) => byText(a.suggestedName, b.suggestedName));
};
