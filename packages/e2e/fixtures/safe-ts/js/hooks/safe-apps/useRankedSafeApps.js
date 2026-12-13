import { useMemo } from "../../stubs/react.js";
import { rankSafeApps } from "../../services/safe-apps/track-app-usage-count.js";
// number of ranked Safe Apps that we want to display
const NUMBER_OF_SAFE_APPS = 5;
const useRankedSafeApps = (safeApps, pinnedSafeApps) => {
	return useMemo(() => {
		if (!safeApps.length) return [];
		// TODO: Remove assertion after migrating to new SDK
		const featuredApps = safeApps.filter((app) => app.featured);
		const rankedPinnedApps = rankSafeApps(pinnedSafeApps);
		const allRankedApps = featuredApps.concat(rankedPinnedApps, pinnedSafeApps);
		// Use a Set to remove duplicates
		return [...new Set(allRankedApps)].slice(0, NUMBER_OF_SAFE_APPS);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [safeApps]);
};
export { useRankedSafeApps };
