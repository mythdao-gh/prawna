import { useMemo } from "../stubs/react.js";
/**
* Pure search filter hook — filters a list of items based on a search query.
*
* @param items - The list to filter
* @param query - The search string
* @param filterBy - Either a key of T to match against, or a callback
*                   that returns true to keep the item
*/
const useSearchFilter = (items, query, filterBy) => {
	return useMemo(() => {
		const trimmed = query.trim().toLowerCase();
		if (!trimmed) return items;
		const matchFn = typeof filterBy === "function" ? filterBy : (item) => String(item[filterBy]).toLowerCase().includes(trimmed);
		return items.filter((item) => matchFn(item, trimmed));
	}, [
		items,
		query,
		filterBy
	]);
};
export default useSearchFilter;
