import useCategoryFilter from "./useCategoryFilter.js";
import { useEffect, useState } from "../../stubs/react.js";
import { useAppsFilterByCategory } from "./useAppsFilterByCategory.js";
import { useAppsSearch } from "./useAppsSearch.js";
import { useAppsFilterByOptimizedForBatch } from "./useAppsFilterByOptimizedForBatch.js";
import useDebounce from "../../@safe-global/utils/hooks/useDebounce.js";
import { SAFE_APPS_EVENTS } from "../../services/analytics/events/safeApps.js";
import { trackSafeAppEvent } from "../../services/analytics/index.js";
const useSafeAppsFilters = (safeAppsList) => {
	const [query, setQuery] = useState("");
	const [selectedCategories, setSelectedCategories] = useState([]);
	const [optimizedWithBatchFilter, setOptimizedWithBatchFilter] = useState(false);
	const filteredAppsByQuery = useAppsSearch(safeAppsList, query);
	const filteredAppsByQueryAndCategories = useAppsFilterByCategory(filteredAppsByQuery, selectedCategories);
	const filteredApps = useAppsFilterByOptimizedForBatch(filteredAppsByQueryAndCategories, optimizedWithBatchFilter);
	const { onSelectCategories } = useCategoryFilter({
		safeAppsList,
		selectedCategories,
		setSelectedCategories
	});
	const debouncedSearchQuery = useDebounce(query, 2e3);
	useEffect(() => {
		if (debouncedSearchQuery) {
			trackSafeAppEvent({
				...SAFE_APPS_EVENTS.SEARCH,
				label: debouncedSearchQuery
			});
		}
	}, [debouncedSearchQuery]);
	return {
		query,
		setQuery,
		selectedCategories,
		setSelectedCategories: onSelectCategories,
		optimizedWithBatchFilter,
		setOptimizedWithBatchFilter,
		filteredApps
	};
};
export default useSafeAppsFilters;
