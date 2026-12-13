import useLocalStorage from "../../../../services/local-storage/useLocalStorage.js";
export const SAFE_PRO_SIDEBAR_BANNER_DISMISSED_KEY = "safeProSidebarBannerDismissed";
export function useSafeProSidebarBannerDismissed() {
	const [isDismissed = false, setIsDismissed] = useLocalStorage(SAFE_PRO_SIDEBAR_BANNER_DISMISSED_KEY);
	return [isDismissed, () => setIsDismissed(true)];
}
