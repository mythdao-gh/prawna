import { useLazySafeAppsGetSafeAppsV1Query } from "../../@safe-global/store/gateway/AUTO_GENERATED/safe-apps.js";
import { Errors, logError } from "../../services/exceptions/index.js";
import useAsync from "../../@safe-global/utils/hooks/useAsync.js";
import { trimTrailingSlash } from "../../utils/url.js";
const useSafeAppFromBackend = (url, chainId) => {
	const [trigger] = useLazySafeAppsGetSafeAppsV1Query();
	const [backendApp, error, loading] = useAsync(async () => {
		if (!chainId) return;
		// We do not have a single standard for storing URLs, it may be stored with or without a trailing slash.
		// But for the request it has to be an exact match.
		const retryUrl = url.endsWith("/") ? trimTrailingSlash(url) : `${url}/`;
		try {
			let result = await trigger({
				chainId,
				clientUrl: window.location.origin,
				url
			}).unwrap();
			if (!result[0]) {
				result = await trigger({
					chainId,
					clientUrl: window.location.origin,
					url: retryUrl
				}).unwrap();
			}
			return result?.[0];
		} catch (e) {
			logError(Errors._900, e);
			throw e;
		}
	}, [
		chainId,
		url,
		trigger
	]);
	return [
		backendApp,
		error,
		loading
	];
};
export { useSafeAppFromBackend };
