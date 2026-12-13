import { useRouter } from "../../../stubs/next.js";
import { useCallback } from "../../../stubs/react.js";
import { WC_URI_SEARCH_PARAM } from "../public/constants.js";
export function useWalletConnectSearchParamUri() {
	const router = useRouter();
	const wcUri = (router.query[WC_URI_SEARCH_PARAM] || "").toString() || null;
	const setWcUri = useCallback((wcUri) => {
		const newQuery = { ...router.query };
		if (!wcUri) {
			delete newQuery[WC_URI_SEARCH_PARAM];
		} else {
			newQuery[WC_URI_SEARCH_PARAM] = wcUri;
		}
		router.replace({
			pathname: router.pathname,
			query: newQuery
		});
	}, [router]);
	return [wcUri, setWcUri];
}
