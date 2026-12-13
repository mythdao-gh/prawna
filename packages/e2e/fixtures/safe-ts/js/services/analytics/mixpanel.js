import mixpanel from "../../stubs/mixpanel-browser.js";
import { IS_PRODUCTION, MIXPANEL_TOKEN } from "../../config/constants.js";
import { APP_VERSION } from "../../config/version.js";
import { DeviceType } from "./types.js";
import { MixpanelEventParams, ADDRESS_PROPERTIES } from "./mixpanel-events.js";
let isMixpanelInitialized = false;
const isAddress = (key) => ADDRESS_PROPERTIES.has(key);
const lowercaseAddress = (value) => {
	if (Array.isArray(value)) {
		return value.map((v) => typeof v === "string" ? v.toLowerCase() : v);
	}
	if (typeof value === "string") {
		return value.toLowerCase();
	}
	return value;
};
const normalizeProperty = ([key, value]) => [key, isAddress(key) ? lowercaseAddress(value) : value];
const normalizeProperties = (properties) => {
	return Object.fromEntries(Object.entries(properties).map(normalizeProperty));
};
const safeMixpanelRegister = (properties) => {
	if (isMixpanelInitialized) {
		mixpanel.register(normalizeProperties(properties));
	}
};
const safeMixpanelPeopleSet = (properties) => {
	if (isMixpanelInitialized) {
		mixpanel.people.set(normalizeProperties(properties));
	}
};
const safeMixpanelTrack = (eventName, properties) => {
	if (isMixpanelInitialized) {
		mixpanel.track(eventName, properties ? normalizeProperties(properties) : undefined);
	}
};
const safeMixpanelIdentify = (userId) => {
	if (isMixpanelInitialized) {
		mixpanel.identify(userId);
	}
};
export const mixpanelInit = () => {
	if (typeof window === "undefined" || isMixpanelInitialized) return;
	if (!MIXPANEL_TOKEN) {
		if (!IS_PRODUCTION) {
			console.warn("[Mixpanel] - No token provided");
		}
		return;
	}
	try {
		mixpanel.init(MIXPANEL_TOKEN, {
			debug: !IS_PRODUCTION,
			persistence: "localStorage",
			autocapture: false,
			batch_requests: true,
			ip: false,
			opt_out_tracking_by_default: true,
			api_host: "https://api-eu.mixpanel.com"
		});
		isMixpanelInitialized = true;
		mixpanel.register({
			[MixpanelEventParams.APP_VERSION]: APP_VERSION,
			[MixpanelEventParams.DEVICE_TYPE]: DeviceType.DESKTOP
		});
		if (!IS_PRODUCTION) {
			console.info("[Mixpanel] - Initialized (opted out by default)");
		}
	} catch (error) {
		console.error("[Mixpanel] - Initialization failed:", error);
	}
};
export const mixpanelSetBlockchainNetwork = (networkName) => {
	safeMixpanelRegister({ [MixpanelEventParams.BLOCKCHAIN_NETWORK]: networkName });
};
export const mixpanelSetDeviceType = (type) => {
	safeMixpanelRegister({ [MixpanelEventParams.DEVICE_TYPE]: type });
};
export const mixpanelSetSafeAddress = (safeAddress) => {
	safeMixpanelRegister({ [MixpanelEventParams.SAFE_ADDRESS]: safeAddress });
};
export const mixpanelSetUserProperties = (properties) => {
	safeMixpanelPeopleSet(properties);
	if (!IS_PRODUCTION && isMixpanelInitialized) {
		console.info("[Mixpanel] - User properties set:", properties);
	}
};
export const mixpanelSetEOAWalletLabel = (label) => {
	safeMixpanelRegister({ [MixpanelEventParams.EOA_WALLET_LABEL]: label });
};
export const mixpanelSetEOAWalletAddress = (address) => {
	safeMixpanelRegister({ [MixpanelEventParams.EOA_WALLET_ADDRESS]: address });
};
export const mixpanelSetEOAWalletNetwork = (network) => {
	safeMixpanelRegister({ [MixpanelEventParams.EOA_WALLET_NETWORK]: network });
};
export const mixpanelSetWorkspaceId = (workspaceId) => {
	safeMixpanelRegister({ [MixpanelEventParams.WORKSPACE_ID]: workspaceId });
};
export const mixpanelSetAuthMethod = (authMethod) => {
	safeMixpanelRegister({ [MixpanelEventParams.AUTH_METHOD]: authMethod });
};
export const mixpanelSetPlanState = (status, tier, role) => {
	safeMixpanelRegister({
		[MixpanelEventParams.PLAN_STATUS]: status,
		[MixpanelEventParams.PLAN_TIER]: tier,
		[MixpanelEventParams.USER_ROLE]: role
	});
};
export const mixpanelTrack = (eventName, properties) => {
	safeMixpanelTrack(eventName, properties);
	if (!IS_PRODUCTION && isMixpanelInitialized) {
		console.info("[Mixpanel] - Event tracked:", eventName, properties);
	}
};
export const mixpanelIdentify = (userId) => {
	const lowercaseUserId = userId.toLowerCase();
	safeMixpanelIdentify(lowercaseUserId);
	if (!IS_PRODUCTION && isMixpanelInitialized) {
		console.info("[Mixpanel] - User identified:", lowercaseUserId);
	}
};
export const mixpanelOptInTracking = () => {
	if (isMixpanelInitialized) {
		mixpanel.opt_in_tracking();
	}
};
export const mixpanelOptOutTracking = () => {
	if (isMixpanelInitialized) {
		try {
			mixpanel.opt_out_tracking();
		} catch {}
	}
};
