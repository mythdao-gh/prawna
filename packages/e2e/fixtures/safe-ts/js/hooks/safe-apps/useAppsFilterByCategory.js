import { useMemo } from "../../stubs/react.js";
const useAppsFilterByCategory = (safeApps, selectedCategories) => {
	const filteredApps = useMemo(() => {
		const hasSelectedCategories = selectedCategories.length > 0;
		if (hasSelectedCategories) {
			return safeApps.filter((safeApp) => selectedCategories.some((category) => safeApp.tags.includes(category)));
		}
		return safeApps;
	}, [safeApps, selectedCategories]);
	return filteredApps;
};
export { useAppsFilterByCategory };
