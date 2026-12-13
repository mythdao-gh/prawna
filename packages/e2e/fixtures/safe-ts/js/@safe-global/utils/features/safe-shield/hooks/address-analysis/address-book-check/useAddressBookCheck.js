import { useMemo } from "../../../../../../../stubs/react.js";
import { AddressCheckMessages } from "../config.js";
import { RecipientStatus, Severity } from "../../../types/index.js";
import isEmpty from "../../../../../../../stubs/lodash.js";
/**
* React hook to check if addresses are known from various sources
* @param addresses - Array of Ethereum addresses to check
* @returns Object containing check results for each address
*/
export const useAddressBookCheck = (chainId, addresses, isInAddressBook, ownedSafes = []) => {
	const results = useMemo(() => {
		const checkResults = {};
		addresses.forEach((address) => {
			if (!address) {
				return;
			}
			// Check if address is in merged address book (local or spaces)
			const isAddressBookContact = isInAddressBook(address, chainId);
			// Check if address is a Safe owned by the currently connected wallet
			const isOwnedSafe = ownedSafes.some((safe) => safe.toLowerCase() === address.toLowerCase());
			// Determine if address is known from any source
			const isKnownAddress = isAddressBookContact || isOwnedSafe;
			// Determine check type based on checks (priority: address book > owned safe > unknown)
			let checkType;
			if (isAddressBookContact) {
				checkType = "ADDRESS_BOOK";
			} else if (isOwnedSafe) {
				checkType = "OWNED_SAFE";
			} else {
				checkType = "UNKNOWN";
			}
			// Get message for this check type
			const message = AddressCheckMessages[checkType];
			// Determine severity
			const severity = isKnownAddress ? Severity.OK : Severity.INFO;
			const type = isKnownAddress ? RecipientStatus.KNOWN_RECIPIENT : RecipientStatus.UNKNOWN_RECIPIENT;
			checkResults[address] = {
				severity,
				type,
				...message
			};
		});
		return isEmpty(checkResults) ? undefined : checkResults;
	}, [
		addresses,
		chainId,
		isInAddressBook,
		ownedSafes
	]);
	return results;
};
