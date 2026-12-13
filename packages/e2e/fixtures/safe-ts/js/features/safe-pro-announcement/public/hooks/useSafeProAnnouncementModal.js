import { useEffect, useState } from "../../../../stubs/react.js";
import { localItem } from "../../../../services/local-storage/local.js";
import { useIsSafeProEnabled } from "../../../../hooks/useIsSafeProEnabled.js";
import { useIsSafeProAnnouncementEnabled } from "./useIsSafeProAnnouncementEnabled.js";
export const SAFE_PRO_ANNOUNCEMENT_SEEN_KEY = "safeProAnnouncementSeen";
const seenStore = localItem(SAFE_PRO_ANNOUNCEMENT_SEEN_KEY);
// Read synchronously, not via useLocalStorage: its store hydrates in an effect, flashing the modal
// at returning visitors for one render.
export function useSafeProAnnouncementModal(isWorkspaceReady) {
	const [isOpen, setIsOpen] = useState(false);
	const isAnnounced = useIsSafeProAnnouncementEnabled();
	const isLive = useIsSafeProEnabled();
	const isReady = isAnnounced && !isLive && isWorkspaceReady;
	useEffect(() => {
		if (!isReady || seenStore.get()) return;
		// Marked on open, not on dismiss: leaving the page counts as having seen it.
		seenStore.set(true);
		setIsOpen(true);
	}, [isReady]);
	return {
		isOpen,
		setIsOpen
	};
}
