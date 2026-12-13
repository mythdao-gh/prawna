import { MixpanelEvent, MixpanelEventParams } from "../../../services/analytics/mixpanel-events.js";
import { trackMixpanelEvent } from "../../../services/analytics/index.js";
export const trackSafeProBannerClick = (location, destinationUrl) => trackMixpanelEvent(MixpanelEvent.SAFE_PRO_BANNER_CLICKED, {
	[MixpanelEventParams.LOCATION]: location,
	[MixpanelEventParams.DESTINATION_URL]: destinationUrl
});
