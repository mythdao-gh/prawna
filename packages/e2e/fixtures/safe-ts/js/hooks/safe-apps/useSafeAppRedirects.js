import { useEffect } from "../../stubs/react.js";
import { useRouter } from "../../stubs/next.js";
import { AppRoutes } from "../../config/routes.js";
const isAppUnavailable = (safeAppData, chainId) => {
	// Only redirect if the app is in the remote list but doesn't support this chain.
	// Custom apps (added via URL) have no safeAppData and should always be allowed.
	return Boolean(safeAppData && !safeAppData.chainIds.includes(chainId));
};
const shouldRedirectToShare = (appUrl, isReady, safe) => {
	return Boolean(appUrl && isReady && !safe);
};
const useSafeAppRedirects = ({ safeAppData, chainId, isSafeAppsEnabled, appUrl, remoteSafeAppsLoading, goToList }) => {
	const router = useRouter();
	useEffect(() => {
		if (!remoteSafeAppsLoading && isAppUnavailable(safeAppData, chainId)) {
			goToList();
		}
	}, [
		safeAppData,
		chainId,
		goToList,
		remoteSafeAppsLoading
	]);
	if (shouldRedirectToShare(appUrl, router.isReady, router.query.safe)) {
		router.push({
			pathname: AppRoutes.share.safeApp,
			query: { appUrl }
		});
	}
	return Boolean(isSafeAppsEnabled && appUrl && router.isReady && router.query.safe);
};
export { useSafeAppRedirects };
