import { gtmTrack, gtmTrackSafeApp } from "./gtm.js";
import { mixpanelTrack } from "./mixpanel.js";
import { GA_TO_MIXPANEL_MAPPING } from "./ga-mixpanel-mapping.js";
import { MixpanelEventParams } from "./mixpanel-events.js";
export const trackEvent = (eventData, additionalParameters) => {
	gtmTrack(eventData);
	const mixpanelEventName = GA_TO_MIXPANEL_MAPPING[eventData.action] || (eventData.event ? GA_TO_MIXPANEL_MAPPING[eventData.event] : undefined);
	if (mixpanelEventName) {
		mixpanelTrack(mixpanelEventName, additionalParameters);
	}
};
export const trackSafeAppEvent = (eventData, safeAppOrName, options) => {
	// For backward compatibility: string for simple events, SafeAppData object for launch events with full properties
	const appName = typeof safeAppOrName === "string" ? safeAppOrName : safeAppOrName?.name;
	gtmTrackSafeApp(eventData, appName, options?.sdkEventData);
	const mixpanelEventName = GA_TO_MIXPANEL_MAPPING[eventData.action] || (eventData.event ? GA_TO_MIXPANEL_MAPPING[eventData.event] : undefined);
	if (mixpanelEventName && safeAppOrName) {
		let mixpanelProperties = {};
		if (typeof safeAppOrName === "object") {
			mixpanelProperties = {
				[MixpanelEventParams.SAFE_APP_NAME]: safeAppOrName.name,
				[MixpanelEventParams.SAFE_APP_TAGS]: safeAppOrName.tags
			};
			if (options?.launchLocation) {
				mixpanelProperties[MixpanelEventParams.LAUNCH_LOCATION] = options.launchLocation;
			}
		} else {
			mixpanelProperties = { [MixpanelEventParams.SAFE_APP_NAME]: safeAppOrName };
		}
		mixpanelTrack(mixpanelEventName, mixpanelProperties);
	}
};
export const trackMixpanelEvent = mixpanelTrack;
