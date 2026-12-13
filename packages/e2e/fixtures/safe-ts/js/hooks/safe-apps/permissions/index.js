import { RestrictedMethods } from "../../../stubs/@safe-global__safe-apps-sdk.js";
import { capitalize } from "../../../@safe-global/utils/utils/formatters.js";
const SAFE_PERMISSIONS_TEXTS = { [RestrictedMethods.requestAddressBook]: {
	displayName: "Address Book",
	description: "Access to your address book"
} };
export const getSafePermissionDisplayValues = (method) => {
	return SAFE_PERMISSIONS_TEXTS[method];
};
export const getBrowserPermissionDisplayValues = (feature) => {
	return {
		displayName: capitalize(feature).replace(/-/g, " "),
		description: `Allow to use - ${feature}`
	};
};
