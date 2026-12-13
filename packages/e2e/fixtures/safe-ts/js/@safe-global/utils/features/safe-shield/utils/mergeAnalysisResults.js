import { StatusGroup } from "../types/index.js";
import { getAddress } from "../../../../../stubs/ethers.js";
/**
* Merges backend and local check results
* Backend provides RECIPIENT_INTERACTION (group 3) and possibly RECIPIENT_ACTIVITY (group 2) for Safe accounts
* Local checks provide ADDRESS_BOOK (group 1) and RECIPIENT_ACTIVITY (group 2, only for EOA)
*/
export function mergeAnalysisResults(fetchedResults, addressBookResult, activityResult) {
	const merged = Object.keys(fetchedResults || {}).reduce((acc, address) => {
		const checksummedAddress = getAddress(address);
		const addressResults = fetchedResults?.[address];
		return addressResults ? {
			...acc,
			[checksummedAddress]: addressResults
		} : acc;
	}, {});
	if (addressBookResult) {
		const addressBookEntries = Object.entries(addressBookResult || {});
		for (const [address, result] of addressBookEntries) {
			const checksummedAddress = getAddress(address);
			merged[checksummedAddress] = {
				...merged[checksummedAddress] || {},
				[StatusGroup.ADDRESS_BOOK]: [result]
			};
		}
	}
	if (activityResult) {
		const activityEntries = Object.entries(activityResult || {});
		for (const [address, result] of activityEntries) {
			if (!result) continue;
			const checksummedAddress = getAddress(address);
			merged[checksummedAddress] = {
				...merged[checksummedAddress] || {},
				[StatusGroup.RECIPIENT_ACTIVITY]: [result]
			};
		}
	}
	return merged;
}
