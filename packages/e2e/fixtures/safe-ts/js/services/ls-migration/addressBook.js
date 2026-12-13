import chains from "../../@safe-global/utils/config/chains.js";
import { isChecksummedAddress } from "../../@safe-global/utils/utils/addresses.js";
import { parseLsValue } from "./common.js";
const OLD_LS_KEY = "SAFE__addressBook";
export const migrateAddressBook = (lsData) => {
	const legacyAb = parseLsValue(lsData[OLD_LS_KEY]);
	if (Array.isArray(legacyAb)) {
		console.log("Migrating address book");
		const newAb = legacyAb.reduce((acc, { address, name, chainId }) => {
			if (!name || !address || !isChecksummedAddress(address) || chainId === chains.rin) {
				return acc;
			}
			acc[chainId] = acc[chainId] || {};
			acc[chainId][address] = name;
			return acc;
		}, {});
		if (Object.keys(newAb).length > 0) {
			return newAb;
		}
	}
};
