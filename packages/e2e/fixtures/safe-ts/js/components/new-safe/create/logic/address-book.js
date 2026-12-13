import { addOrUpdateSafe } from "../../../../store/addedSafesSlice.js";
import { upsertAddressBookEntries } from "../../../../store/addressBookSlice.js";
import { defaultSafeInfo } from "../../../../@safe-global/store/slices/SafeInfo/utils.js";
export const updateAddressBook = (chainIds, address, name, owners, threshold) => {
	return (dispatch) => {
		dispatch(upsertAddressBookEntries({
			chainIds,
			address,
			name
		}));
		owners.forEach((owner) => {
			const entryName = owner.name || owner.ens;
			if (entryName) {
				dispatch(upsertAddressBookEntries({
					chainIds,
					address: owner.address,
					name: entryName
				}));
			}
		});
		chainIds.forEach((chainId) => {
			dispatch(addOrUpdateSafe({ safe: {
				...defaultSafeInfo,
				address: {
					value: address,
					name
				},
				threshold,
				owners: owners.map((owner) => ({
					value: owner.address,
					name: owner.name || owner.ens
				})),
				chainId,
				nonce: 0
			} }));
		});
	};
};
