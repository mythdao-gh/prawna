import { useMemo } from "../stubs/react.js";
import { selectAddressBookByChain } from "../store/addressBookSlice.js";
import useChainId from "./useChainId.js";
import { ContactSource, useMergedAddressBooks } from "./useAllAddressBooks.js";
import { useAppSelector } from "../store/index.js";
import { useAddressBookSource } from "../components/common/AddressBookSourceProvider.js";
/**
* Returns an address book for a given chain adhering to the merge logic from spaces and local
*/
const useAddressBook = (chainId) => {
	const fallbackChainId = useChainId();
	const actualChainId = chainId || fallbackChainId;
	const source = useAddressBookSource();
	const mergedAddressBook = useMergedAddressBooks(actualChainId);
	const localAddressBook = useAppSelector((state) => selectAddressBookByChain(state, actualChainId));
	const merged = useMemo(() => {
		const out = {};
		for (const contact of mergedAddressBook.list) {
			if (!contact.chainIds.includes(actualChainId)) continue;
			if (source === "spaceOnly" && contact.source !== ContactSource.space) continue;
			const key = contact.address;
			if (out[key] == null && contact.name?.trim()) {
				out[key] = contact.name;
			}
		}
		return out;
	}, [
		mergedAddressBook,
		actualChainId,
		source
	]);
	if (source === "localOnly") return localAddressBook;
	return merged;
};
export default useAddressBook;
