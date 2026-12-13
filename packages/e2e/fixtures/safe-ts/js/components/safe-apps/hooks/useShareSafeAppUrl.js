import { useRouter } from "../../../stubs/next.js";
import { resolveHref } from "../../../stubs/next.js";
import { useEffect, useState } from "../../../stubs/react.js";
import { AppRoutes } from "../../../config/routes.js";
import { useCurrentChain } from "../../../hooks/useChains.js";
export const useShareSafeAppUrl = (appUrl) => {
	const router = useRouter();
	const chain = useCurrentChain();
	const [shareSafeAppUrl, setShareSafeAppUrl] = useState("");
	useEffect(() => {
		if (typeof window === "undefined") {
			return;
		}
		const shareUrlObj = {
			protocol: window.location.protocol,
			host: window.location.host,
			pathname: AppRoutes.share.safeApp,
			query: {
				appUrl,
				chain: chain?.shortName
			}
		};
		setShareSafeAppUrl(resolveHref(router, shareUrlObj));
	}, [
		appUrl,
		chain?.shortName,
		router
	]);
	return shareSafeAppUrl;
};
