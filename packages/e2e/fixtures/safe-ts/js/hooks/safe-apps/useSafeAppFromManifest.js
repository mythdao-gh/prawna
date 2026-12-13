import { useMemo } from "../../stubs/react.js";
import { Errors, logError } from "../../services/exceptions/index.js";
import { fetchSafeAppFromManifest } from "../../services/safe-apps/manifest.js";
import useAsync from "../../@safe-global/utils/hooks/useAsync.js";
import { getEmptySafeApp } from "../../components/safe-apps/utils.js";
import { asError } from "../../@safe-global/utils/services/exceptions/utils.js";
const useSafeAppFromManifest = (appUrl, chainId, safeAppData) => {
	const [data, , isLoading] = useAsync(() => {
		if (!appUrl || !chainId || !safeAppData) return;
		return fetchSafeAppFromManifest(appUrl, chainId).catch((e) => {
			logError(Errors._903, `${appUrl}, ${asError(e).message}`);
			throw e;
		});
	}, [
		appUrl,
		chainId,
		safeAppData
	]);
	const emptyApp = useMemo(() => getEmptySafeApp(appUrl, safeAppData), [appUrl, safeAppData]);
	return {
		safeApp: data || emptyApp,
		isLoading
	};
};
export { useSafeAppFromManifest };
