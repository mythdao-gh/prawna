// Be careful what you import here as it will increase the service worker bundle size
import { createStore as createIndexedDb, update as updateIndexedDb } from "../../stubs/idb-keyval.js";
import { isWebhookEvent, WebhookType } from "../../service-workers/firebase-messaging/webhook-types.js";
export const getNotificationTrackingKey = (chainId, type) => {
	return `${chainId}:${type}`;
};
export const parseNotificationTrackingKey = (key) => {
	const [chainId, type] = key.split(":");
	if (!Object.values(WebhookType).includes(type)) {
		throw new Error(`Invalid notification tracking key: ${key}`);
	}
	return {
		chainId,
		type
	};
};
export const createNotificationTrackingIndexedDb = () => {
	const DB_NAME = "notifications-tracking-database";
	const STORE_NAME = "notifications-tracking-store";
	return createIndexedDb(DB_NAME, STORE_NAME);
};
export const DEFAULT_WEBHOOK_TRACKING = {
	shown: 0,
	opened: 0
};
export const cacheServiceWorkerPushNotificationTrackingEvent = (property, data) => {
	if (!isWebhookEvent(data)) {
		return;
	}
	const key = getNotificationTrackingKey(data.chainId, data.type);
	const store = createNotificationTrackingIndexedDb();
	updateIndexedDb(key, (notificationCount) => {
		if (notificationCount) {
			return {
				...notificationCount,
				[property]: (notificationCount[property] ?? 0) + 1
			};
		}
		return {
			...DEFAULT_WEBHOOK_TRACKING,
			[property]: (DEFAULT_WEBHOOK_TRACKING[property] ?? 0) + 1
		};
	}, store).catch(() => null);
};
