import { useMemo } from "../../../../stubs/react.js";
import Fuse from "../../../../stubs/fuse.js.js";
/**
* Custom hook to filter the address book by a search query.
*
* @param contactItems - The contact items
* @param searchQuery - The string to filter by (address or name).
* @returns A list of objects matching the search query.
*/
export function useContactSearch(contactItems, searchQuery) {
	const fuse = useMemo(() => {
		return new Fuse(contactItems, {
			keys: ["address", "name"],
			includeScore: true,
			threshold: .3
		});
	}, [contactItems]);
	const results = useMemo(() => {
		if (!searchQuery) return contactItems;
		return fuse.search(searchQuery).map((result) => result.item);
	}, [
		searchQuery,
		contactItems,
		fuse
	]);
	return results;
}
