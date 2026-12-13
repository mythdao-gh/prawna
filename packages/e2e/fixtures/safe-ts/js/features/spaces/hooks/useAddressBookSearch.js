import { useMemo } from "../../../stubs/react.js";
import Fuse from "../../../stubs/fuse.js.js";
const useAddressBookSearch = (contacts, query) => {
	const fuse = useMemo(() => new Fuse(contacts, {
		keys: [{ name: "name" }, { name: "address" }],
		threshold: .2,
		findAllMatches: true,
		ignoreLocation: true
	}), [contacts]);
	return useMemo(() => query ? fuse.search(query).map((result) => result.item) : contacts, [
		fuse,
		query,
		contacts
	]);
};
export default useAddressBookSearch;
