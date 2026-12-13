import { trackEvent } from "../../../services/analytics/index.js";
import { WALLETCONNECT_EVENTS } from "../../../services/analytics/events/walletconnect.js";
import { MixpanelEventParams } from "../../../services/analytics/mixpanel-events.js";
export const getSuggestionParams = (origin, safeApp) => ({
	[MixpanelEventParams.APP_URL]: origin,
	[MixpanelEventParams.SAFE_APP_NAME]: safeApp.name
});
/** The suggestion-result event, as `trackEvent` arguments or as `Track` props */
export const getSuggestionResultEvent = (origin, safeApp, { result, remember }) => ({
	event: {
		...WALLETCONNECT_EVENTS.SAFE_APP_SUGGESTION_RESULT,
		label: origin
	},
	params: {
		...getSuggestionParams(origin, safeApp),
		[MixpanelEventParams.RESULT]: result,
		[MixpanelEventParams.REMEMBER_CHOICE]: remember
	}
});
const trackedRequests = [
	"personal_sign",
	"eth_sign",
	"eth_signTypedData",
	"eth_signTypedData_v4",
	"eth_sendTransaction",
	"wallet_sendCalls"
];
export const trackRequest = (peerUrl, method) => {
	if (trackedRequests.includes(method)) {
		trackEvent({
			...WALLETCONNECT_EVENTS.REQUEST,
			label: peerUrl
		});
	}
};
