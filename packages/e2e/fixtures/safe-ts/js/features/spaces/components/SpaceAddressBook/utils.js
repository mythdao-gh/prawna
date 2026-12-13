import { ADDRESS_BOOK_NAME_MAX_LENGTH, NAME_MIN_LENGTH, sanitizeName, validateName } from "../../../../@safe-global/utils/validation/names.js";
export const flattenAddressBook = (allAddressBooks) => {
	return Object.entries(allAddressBooks).flatMap(([chainId, addressBook]) => {
		return Object.entries(addressBook).map(([address, name]) => ({
			chainId,
			address,
			name
		}));
	});
};
export const createContactItems = (data) => {
	return Object.entries(data.contacts).map(([contactItemId, name]) => {
		const [chainId, address] = contactItemId.split(":");
		if (!name) return;
		return {
			chainIds: [chainId],
			address,
			name: sanitizeName(name)
		};
	}).filter((item) => !!item);
};
export const getSelectedAddresses = (contacts) => {
	const selectedAddresses = new Set();
	Object.entries(contacts).forEach(([contactId, contactName]) => {
		if (contactName) {
			const [, address] = contactId.split(":");
			selectedAddresses.add(address);
		}
	});
	return selectedAddresses;
};
export const getContactId = (contact) => {
	return `${contact.chainId}:${contact.address}`;
};
// Local contacts are unrestricted, so names are validated against the shared workspace
// name schema before they can be proposed to the workspace.
export const validateContactName = (name) => validateName(sanitizeName(name), {
	minLength: NAME_MIN_LENGTH,
	maxLength: ADDRESS_BOOK_NAME_MAX_LENGTH
});
export const getRenameContactTooltip = (nameError) => `Rename this contact to add it to the Workspace. ${nameError}`;
