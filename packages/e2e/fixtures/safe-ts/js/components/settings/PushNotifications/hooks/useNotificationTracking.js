import { keys as keysFromIndexedDb, update as updateIndexedDb } from "../../../../stubs/idb-keyval.js";
import { useEffect } from "../../../../stubs/react.js";
import { DEFAULT_WEBHOOK_TRACKING, createNotificationTrackingIndexedDb, parseNotificationTrackingKey } from "../../../../services/push-notifications/tracking.js";
import { trackEvent } from "../../../../services/analytics/index.js";
import { PUSH_NOTIFICATION_EVENTS } from "../../../../services/analytics/events/push-notifications.js";
import ErrorCodes from "../../../../@safe-global/utils/services/exceptions/ErrorCodes.js";
import { logError } from "../../../../services/exceptions/index.js";
import { useHasFeature } from "../../../../hooks/useChains.js";
import { FEATURES } from "../../../../@safe-global/utils/utils/chains.js";
const trackNotificationEvents = (chainId, type, notificationCount) => {
	// Shown notifications
	for (let i = 0; i < notificationCount.shown; i++) {
		trackEvent({
			...PUSH_NOTIFICATION_EVENTS.SHOW_NOTIFICATION,
			label: type,
			chainId
		});
	}
	// Opened notifications
	for (let i = 0; i < notificationCount.opened; i++) {
		trackEvent({
			...PUSH_NOTIFICATION_EVENTS.OPEN_NOTIFICATION,
			label: type,
			chainId
		});
	}
};
const handleTrackCachedNotificationEvents = async (trackingStore) => {
	try {
		// Get all tracked webhook events by chainId, e.g. "1:NEW_CONFIRMATION"
		const trackedNotificationKeys = await keysFromIndexedDb(trackingStore);
		// Get the number of notifications shown/opened and track then clear the cache
		const promises = trackedNotificationKeys.map((key) => {
			return updateIndexedDb(key, (notificationCount) => {
				if (notificationCount) {
					const { chainId, type } = parseNotificationTrackingKey(key);
					trackNotificationEvents(chainId, type, notificationCount);
				}
				// Return the default cache with 0 shown/opened events
				return DEFAULT_WEBHOOK_TRACKING;
			}, trackingStore);
		});
		await Promise.all(promises);
	} catch (e) {
		logError(ErrorCodes._401, e);
	}
};
export const useNotificationTracking = () => {
	const isNotificationFeatureEnabled = useHasFeature(FEATURES.PUSH_NOTIFICATIONS);
	useEffect(() => {
		if (typeof indexedDB !== "undefined" && isNotificationFeatureEnabled) {
			handleTrackCachedNotificationEvents(createNotificationTrackingIndexedDb());
		}
	}, [isNotificationFeatureEnabled]);
};
