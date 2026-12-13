// Be careful what you import here as it will increase the service worker bundle size
import { createStore as createIndexedDb } from "../../stubs/idb-keyval.js";
export let NotificationsTokenVersion = /* @__PURE__ */ function(NotificationsTokenVersion) {
	// V1 is the initial version of the notifications token
	NotificationsTokenVersion[NotificationsTokenVersion["V1"] = 1] = "V1";
	// V2 is the version after the migration to the new notification service
	NotificationsTokenVersion[NotificationsTokenVersion["V2"] = 2] = "V2";
	return NotificationsTokenVersion;
}({});
export const getPushNotificationPrefsKey = (chainId, safeAddress) => {
	return `${chainId}:${safeAddress}`;
};
export const createPushNotificationUuidIndexedDb = () => {
	const DB_NAME = "notifications-uuid-database";
	const STORE_NAME = "notifications-uuid-store";
	return createIndexedDb(DB_NAME, STORE_NAME);
};
export const createPushNotificationPrefsIndexedDb = () => {
	const DB_NAME = "notifications-preferences-database";
	const STORE_NAME = "notifications-preferences-store";
	return createIndexedDb(DB_NAME, STORE_NAME);
};
