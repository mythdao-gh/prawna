import { useRouter } from "../../stubs/next.js";
import { sanitizeUrl } from "../../utils/url.js";
import { useEffect, useMemo, useState } from "../../stubs/react.js";
const useSafeAppUrl = () => {
	const router = useRouter();
	const [appUrl, setAppUrl] = useState();
	useEffect(() => {
		if (!router.isReady) return;
		setAppUrl(router.query.appUrl?.toString());
	}, [router]);
	return useMemo(() => appUrl ? sanitizeUrl(appUrl) : undefined, [appUrl]);
};
export { useSafeAppUrl };
