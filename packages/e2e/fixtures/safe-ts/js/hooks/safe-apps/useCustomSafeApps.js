import { useState, useEffect, useCallback } from "../../stubs/react.js";
import local from "../../services/local-storage/local.js";
import { fetchSafeAppFromManifest } from "../../services/safe-apps/manifest.js";
import useChainId from "../useChainId.js";
const CUSTOM_SAFE_APPS_STORAGE_KEY = "customSafeApps";
const getChainSpecificSafeAppsStorageKey = (chainId) => `${CUSTOM_SAFE_APPS_STORAGE_KEY}-${chainId}`;
/*
This hook is used to manage the list of custom safe apps.
What it does:
1. Loads a list of custom safe apps from local storage
2. Does some backward compatibility checks (supported app networks, etc)
3. Tries to fetch the app info (manifest.json) from the app url
*/
const useCustomSafeApps = () => {
	const [customSafeApps, setCustomSafeApps] = useState([]);
	const [loading, setLoading] = useState(false);
	const chainId = useChainId();
	const updateCustomSafeApps = useCallback((newCustomSafeApps) => {
		setCustomSafeApps(newCustomSafeApps);
		const chainSpecificSafeAppsStorageKey = getChainSpecificSafeAppsStorageKey(chainId);
		local.setItem(chainSpecificSafeAppsStorageKey, newCustomSafeApps.map((app) => ({ url: app.url })));
	}, [chainId]);
	useEffect(() => {
		const loadCustomApps = async () => {
			setLoading(true);
			const chainSpecificSafeAppsStorageKey = getChainSpecificSafeAppsStorageKey(chainId);
			const storedApps = local.getItem(chainSpecificSafeAppsStorageKey) || [];
			const appManifests = await Promise.allSettled(storedApps.map((app) => fetchSafeAppFromManifest(app.url, chainId)));
			const resolvedApps = appManifests.filter((promiseResult) => promiseResult.status === "fulfilled").map((promiseResult) => promiseResult.value);
			setCustomSafeApps(resolvedApps);
			setLoading(false);
		};
		loadCustomApps();
	}, [chainId]);
	return {
		customSafeApps,
		loading,
		updateCustomSafeApps
	};
};
export { useCustomSafeApps };
