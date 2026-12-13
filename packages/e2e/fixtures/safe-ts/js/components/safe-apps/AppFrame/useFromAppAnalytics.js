import { useCallback, useEffect } from "../../../stubs/react.js";
import { EventType } from "../../../services/analytics/types.js";
import { trackSafeAppEvent } from "../../../services/analytics/index.js";
import { SAFE_APPS_ANALYTICS_CATEGORY } from "../../../services/analytics/events/safeApps.js";
//TODO: Remove Safe Apps old domain when all migrated to the new one
const ALLOWED_DOMAINS = [
	/^http:\/\/localhost:[0-9]{4}$/,
	/^https:\/\/safe-apps\.dev\.5afe\.dev$/,
	/^https:\/\/apps\.gnosis-safe\.io$/,
	/^https:\/\/apps-portal\.safe\.global$/,
	/^https:\/\/community\.safe\.global$/,
	/^https:\/\/safe-dao-governance\.staging\.5afe\.dev$/,
	/^https:\/\/safe-dao-governance\.dev\.5afe\.dev$/
];
const useAnalyticsFromSafeApp = (iframeRef) => {
	const isValidMessage = useCallback((msg) => {
		if (!msg.data) return false;
		const isFromIframe = iframeRef.current?.contentWindow === msg.source;
		const isCategoryAllowed = msg.data.category === SAFE_APPS_ANALYTICS_CATEGORY;
		const isDomainAllowed = ALLOWED_DOMAINS.find((regExp) => regExp.test(msg.origin)) !== undefined;
		return isFromIframe && isCategoryAllowed && isDomainAllowed;
	}, [iframeRef]);
	const handleIncomingMessage = useCallback((msg) => {
		if (!isValidMessage(msg)) {
			return;
		}
		const { action, label, safeAppName } = msg.data;
		trackSafeAppEvent({
			event: EventType.SAFE_APP,
			category: SAFE_APPS_ANALYTICS_CATEGORY,
			action,
			label
		}, safeAppName);
	}, [isValidMessage]);
	useEffect(() => {
		window.addEventListener("message", handleIncomingMessage);
		return () => {
			window.removeEventListener("message", handleIncomingMessage);
		};
	}, [handleIncomingMessage]);
};
export default useAnalyticsFromSafeApp;
