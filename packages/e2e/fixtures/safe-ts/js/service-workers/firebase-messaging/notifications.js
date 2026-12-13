// Be careful what you import here as it will increase the service worker bundle size
import { get as getFromIndexedDb } from "../../stubs/idb-keyval.js";
import { AppRoutes } from "../../config/routes.js";
import { FIREBASE_IS_PRODUCTION } from "../../services/push-notifications/firebase.js";
import { getPushNotificationPrefsKey, createPushNotificationPrefsIndexedDb } from "../../services/push-notifications/preferences.js";
import { Notifications } from "./notification-mapper.js";
import { getChainsConfig, setBaseUrl } from "./gateway-utils.js";
import { isWebhookEvent } from "./webhook-types.js";
const GATEWAY_URL_PRODUCTION = process.env.NEXT_PUBLIC_GATEWAY_URL_PRODUCTION || "https://safe-client.safe.global";
const GATEWAY_URL_STAGING = process.env.NEXT_PUBLIC_GATEWAY_URL_STAGING || "https://safe-client.staging.5afe.dev";
const CONFIG_SERVICE_KEY = process.env.NEXT_PUBLIC_CONFIG_SERVICE_KEY || "WALLET_WEB";
// localStorage cannot be accessed in service workers so we reference the flag from the environment
const GATEWAY_URL = FIREBASE_IS_PRODUCTION ? GATEWAY_URL_PRODUCTION : GATEWAY_URL_STAGING;
// Set base URL for direct fetch calls (service workers can't use Redux store)
setBaseUrl(GATEWAY_URL);
const getLink = (data, shortName) => {
	const URL = self.location.origin;
	if (!shortName) {
		return URL;
	}
	const withRoute = (route) => {
		return `${URL}${route}?safe=${shortName}:${data.address}`;
	};
	if ("safeTxHash" in data) {
		return `${withRoute(AppRoutes.transactions.tx)}&id=${data.safeTxHash}`;
	}
	return withRoute(AppRoutes.transactions.history);
};
export const _parseServiceWorkerWebhookPushNotification = async (data) => {
	const chain = await getChainsConfig(CONFIG_SERVICE_KEY).then(({ results }) => results.find((chain) => chain.chainId === data.chainId)).catch(() => undefined);
	// Can be safely casted as `data.type` is a mapped type of `NotificationsMap`
	const notification = await Notifications[data.type](data, chain);
	if (notification) {
		return {
			...notification,
			link: getLink(data, chain?.shortName)
		};
	}
};
export const shouldShowServiceWorkerPushNotification = async (payload) => {
	if (!isWebhookEvent(payload.data)) {
		return true;
	}
	const { chainId, address, type } = payload.data;
	const key = getPushNotificationPrefsKey(chainId, address);
	const store = createPushNotificationPrefsIndexedDb();
	const preferencesStore = await getFromIndexedDb(key, store).catch(() => null);
	if (!preferencesStore) {
		return false;
	}
	return preferencesStore.preferences[type];
};
export const parseServiceWorkerPushNotification = async (payload) => {
	// Manually dispatched notifications from the Firebase admin panel; displayed as is
	if (!isWebhookEvent(payload.data)) {
		return payload.notification;
	}
	// Transaction Service-dispatched notification
	return _parseServiceWorkerWebhookPushNotification(payload.data);
};
