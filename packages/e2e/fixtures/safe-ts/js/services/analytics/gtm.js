/**
* Google Tag Manager-related functions.
*
* Initializes and un-initializes GTM in production or dev mode.
* Allows sending datalayer events to GTM.
*
* This service should NOT be used directly by components. Use the `analytics` service instead.
*/
import { sendGAEvent } from "../../stubs/@next__third-parties__google.js";
import Cookies from "../../stubs/js-cookie.js";
import { SAFE_APPS_GA_TRACKING_ID, GA_TRACKING_ID, IS_PRODUCTION } from "../../config/constants.js";
import { APP_VERSION } from "../../config/version.js";
import { EventType, DeviceType } from "./types.js";
import { SAFE_APPS_SDK_CATEGORY } from "./events/safeApps.js";
import { getAbTest } from "../tracking/abTesting.js";
import { AppRoutes } from "../../config/routes.js";
import { reloadPage } from "../../utils/navigation.js";
const commonEventParams = {
	appVersion: APP_VERSION,
	chainId: "",
	deviceType: DeviceType.DESKTOP,
	safeAddress: ""
};
export const gtmSetChainId = (chainId) => {
	commonEventParams.chainId = chainId;
};
export const gtmSetDeviceType = (type) => {
	commonEventParams.deviceType = type;
};
export const gtmSetSafeAddress = (safeAddress) => {
	commonEventParams.safeAddress = safeAddress.slice(2);
};
export const gtmEnableCookies = () => {
	window.gtag?.("consent", "update", { analytics_storage: "granted" });
};
export const gtmDisableCookies = () => {
	window.gtag?.("consent", "update", { analytics_storage: "denied" });
	const GA_COOKIE_LIST = [
		"_ga",
		"_gat",
		"_gid"
	];
	const GA_PREFIX = "_ga_";
	const allCookies = document.cookie.split(";").map((cookie) => cookie.split("=")[0].trim());
	const gaCookies = allCookies.filter((cookie) => cookie.startsWith(GA_PREFIX));
	GA_COOKIE_LIST.concat(gaCookies).forEach((cookie) => {
		Cookies.remove(cookie, {
			path: "/",
			domain: `.${location.host.split(".").slice(-2).join(".")}`
		});
	});
	// Injected script will remain in memory until new session
	reloadPage();
};
export const gtmSetUserProperty = (name, value) => {
	window.gtag?.("set", "user_properties", { [name]: value });
	if (!IS_PRODUCTION) {
		console.info("[GTM] -", "set user_properties", name, "=", value);
	}
};
export const gtmTrack = (eventData) => {
	const gtmEvent = {
		...commonEventParams,
		event: eventData.event || EventType.CLICK,
		eventCategory: eventData.category,
		eventAction: eventData.action,
		chainId: eventData.chainId || commonEventParams.chainId,
		send_to: GA_TRACKING_ID
	};
	if (eventData.event) {
		gtmEvent.eventType = eventData.event;
	} else {
		gtmEvent.eventType = undefined;
	}
	if (eventData.label !== undefined) {
		gtmEvent.eventLabel = eventData.label;
	} else {
		// Otherwise, whatever was in the datalayer before will be reused
		gtmEvent.eventLabel = undefined;
	}
	const abTest = getAbTest();
	if (abTest) {
		gtmEvent.abTest = abTest;
	}
	sendEvent(gtmEvent.event, gtmEvent);
};
export const gtmTrackPageview = (pagePath, pathWithQuery) => {
	const gtmEvent = {
		...commonEventParams,
		event: EventType.PAGEVIEW,
		page_location: `${location.origin}${pathWithQuery}`,
		page_path: pagePath,
		send_to: GA_TRACKING_ID
	};
	sendEvent("page_view", gtmEvent);
};
export const normalizeAppName = (appName) => {
	// App name is a URL
	if (appName?.startsWith("http")) {
		// Strip search query and hash
		return appName.split("?")[0].split("#")[0];
	}
	return appName || "";
};
export const gtmTrackSafeApp = (eventData, appName, sdkEventData) => {
	if (!location.pathname.startsWith(AppRoutes.apps.index) && !eventData.label) {
		return;
	}
	const safeAppGtmEvent = {
		...commonEventParams,
		event: EventType.SAFE_APP,
		eventCategory: eventData.category,
		eventAction: eventData.action,
		safeAppName: normalizeAppName(appName),
		safeAppEthMethod: "",
		safeAppMethod: "",
		safeAppSDKVersion: "",
		send_to: SAFE_APPS_GA_TRACKING_ID
	};
	if (eventData.category === SAFE_APPS_SDK_CATEGORY) {
		safeAppGtmEvent.safeAppMethod = sdkEventData?.method;
		safeAppGtmEvent.safeAppEthMethod = sdkEventData?.ethMethod;
		safeAppGtmEvent.safeAppSDKVersion = sdkEventData?.version;
	}
	if (eventData.label) {
		safeAppGtmEvent.eventLabel = eventData.label;
	}
	sendEvent("safeAppEvent", safeAppGtmEvent);
};
const sendEvent = (eventName, data) => {
	// GA is only loaded after analytics consent
	if (!window.gtag) return;
	sendGAEvent("event", eventName, data);
	if (!IS_PRODUCTION) {
		console.info("[GA] -", data);
	}
};
