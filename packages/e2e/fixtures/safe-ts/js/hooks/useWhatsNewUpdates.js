import { useCallback } from "../stubs/react.js";
import { BEAMER_ID } from "../config/constants.js";
import { useAppSelector } from "../store/index.js";
import { useGetBeamerUpdatesQuery } from "../store/api/beamer.js";
import { CookieAndTermType, hasConsentFor } from "../store/cookiesAndTermsSlice.js";
import local from "../services/local-storage/local.js";
import useLocalStorage from "../services/local-storage/useLocalStorage.js";
const LAST_SEEN_KEY = "whatsNewLastSeen";
// Only matters while Beamer's live connection is down; otherwise a new post is fetched as soon as Beamer announces it.
const POLLING_INTERVAL = 5 * 60 * 1e3;
export const useWhatsNewUpdates = () => {
	const hasConsent = useAppSelector((state) => hasConsentFor(state, CookieAndTermType.UPDATES));
	const [storedLastSeen, setLastSeen] = useLocalStorage(LAST_SEEN_KEY);
	// useLocalStorage reads storage only after mount; without this the first request would go out without the date.
	const lastSeen = storedLastSeen ?? local.getItem(LAST_SEEN_KEY) ?? undefined;
	const { data } = useGetBeamerUpdatesQuery({
		productId: BEAMER_ID,
		lastSeen
	}, {
		skip: !hasConsent || !BEAMER_ID,
		pollingInterval: POLLING_INTERVAL
	});
	const markAsSeen = useCallback(() => setLastSeen(new Date().toISOString()), [setLastSeen]);
	return {
		unreadCount: data?.unreadCount ?? 0,
		topBar: data?.topBar,
		cornerCard: data?.cornerCard,
		markAsSeen
	};
};
