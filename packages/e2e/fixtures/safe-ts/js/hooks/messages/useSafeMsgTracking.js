import { useEffect } from "../../stubs/react.js";
import { trackEvent } from "../../services/analytics/index.js";
import { WALLET_EVENTS } from "../../services/analytics/events/wallet.js";
import { SafeMsgEvent, safeMsgSubscribe } from "../../services/safe-messages/safeMsgEvents.js";
const safeMsgEvents = {
	[SafeMsgEvent.PROPOSE]: WALLET_EVENTS.SIGN_MESSAGE,
	[SafeMsgEvent.CONFIRM_PROPOSE]: WALLET_EVENTS.CONFIRM_MESSAGE
};
export const useSafeMsgTracking = () => {
	useEffect(() => {
		const unsubFns = Object.entries(safeMsgEvents).map(([safeMsgEvent, analyticsEvent]) => safeMsgSubscribe(safeMsgEvent, () => {
			trackEvent(analyticsEvent);
		}));
		return () => {
			unsubFns.forEach((unsub) => unsub());
		};
	}, []);
};
