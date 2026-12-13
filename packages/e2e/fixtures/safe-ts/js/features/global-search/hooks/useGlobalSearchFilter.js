import { useEffect, useId, useRef } from "../../../stubs/react.js";
import { useSectionVisibility } from "../../../@safe-global/views/features.js";
import useSearchFilter from "../../../hooks/useSearchFilter.js";
/**
* Filters a list of items based on a search query.
* Automatically reports whether there are results to the SectionVisibilityContext.
*
* @param items - The list to filter
* @param query - The search string
* @param filterBy - Either a key of T to match against, or a callback that returns
*                   true to keep the item and false to remove it
*/
const useGlobalSearchFilter = (items, query, filterBy) => {
	const { reportVisibility } = useSectionVisibility();
	const id = useId();
	const idRef = useRef(id);
	const filteredItems = useSearchFilter(items, query, filterBy);
	useEffect(() => {
		const currentId = idRef.current;
		reportVisibility(currentId, filteredItems.length > 0);
		return () => reportVisibility(currentId, false);
	}, [reportVisibility, filteredItems.length]);
	return filteredItems;
};
export default useGlobalSearchFilter;
