import { useMemo, useCallback } from "../../stubs/react.js";
import { useRemoteSafeApps } from "./useRemoteSafeApps.js";
import { useCustomSafeApps } from "./useCustomSafeApps.js";
import { usePinnedSafeApps } from "./usePinnedSafeApps.js";
import { useBrowserPermissions } from "./permissions/useBrowserPermissions.js";
import { useSafePermissions } from "./permissions/useSafePermissions.js";
import { useRankedSafeApps } from "./useRankedSafeApps.js";
import { SAFE_APPS_EVENTS } from "../../services/analytics/events/safeApps.js";
import { trackSafeAppEvent } from "../../services/analytics/index.js";
import { getOrigin } from "../../components/safe-apps/utils.js";
import { useSafeAppUrl } from "./useSafeAppUrl.js";
const useSafeApps = () => {
	const [remoteSafeApps = [], remoteSafeAppsError, remoteSafeAppsLoading] = useRemoteSafeApps();
	const { customSafeApps, loading: customSafeAppsLoading, updateCustomSafeApps } = useCustomSafeApps();
	const { pinnedSafeAppIds, updatePinnedSafeApps } = usePinnedSafeApps();
	const { removePermissions: removeSafePermissions } = useSafePermissions();
	const { removePermissions: removeBrowserPermissions } = useBrowserPermissions();
	const appUrl = useSafeAppUrl();
	const allSafeApps = useMemo(() => remoteSafeApps.concat(customSafeApps).sort((a, b) => a.name.localeCompare(b.name)), [remoteSafeApps, customSafeApps]);
	const pinnedSafeApps = useMemo(() => remoteSafeApps.filter((app) => pinnedSafeAppIds.has(app.id)), [remoteSafeApps, pinnedSafeAppIds]);
	const rankedSafeApps = useRankedSafeApps(allSafeApps, pinnedSafeApps);
	const addCustomApp = useCallback((app) => {
		updateCustomSafeApps([...customSafeApps, app]);
	}, [updateCustomSafeApps, customSafeApps]);
	const removeCustomApp = useCallback((appId) => {
		updateCustomSafeApps(customSafeApps.filter((app) => app.id !== appId));
		const app = customSafeApps.find((app) => app.id === appId);
		if (app) {
			removeSafePermissions(app.url);
			removeBrowserPermissions(app.url);
		}
	}, [
		updateCustomSafeApps,
		customSafeApps,
		removeSafePermissions,
		removeBrowserPermissions
	]);
	const togglePin = (appId, eventLabel) => {
		const alreadyPinned = pinnedSafeAppIds.has(appId);
		const newSet = new Set(pinnedSafeAppIds);
		const appName = allSafeApps.find((app) => app.id === appId)?.name;
		if (alreadyPinned) {
			newSet.delete(appId);
			trackSafeAppEvent({
				...SAFE_APPS_EVENTS.UNPIN,
				label: eventLabel
			}, appName);
		} else {
			newSet.add(appId);
			trackSafeAppEvent({
				...SAFE_APPS_EVENTS.PIN,
				label: eventLabel
			}, appName);
		}
		updatePinnedSafeApps(newSet);
	};
	const getSafeAppByUrl = useCallback((appUrl) => {
		const appHostname = getOrigin(appUrl);
		return allSafeApps.find((app) => app.url === appUrl) || allSafeApps.find((app) => getOrigin(app.url) === appHostname);
	}, [allSafeApps]);
	const currentSafeApp = useMemo(() => {
		return appUrl ? getSafeAppByUrl(appUrl) : undefined;
	}, [getSafeAppByUrl, appUrl]);
	return {
		allSafeApps,
		rankedSafeApps,
		remoteSafeApps,
		remoteSafeAppsLoading: remoteSafeAppsLoading || !(remoteSafeApps || remoteSafeAppsError),
		remoteSafeAppsError,
		pinnedSafeApps,
		pinnedSafeAppIds,
		togglePin,
		customSafeApps,
		customSafeAppsLoading,
		addCustomApp,
		removeCustomApp,
		getSafeAppByUrl,
		currentSafeApp
	};
};
export { useSafeApps };
