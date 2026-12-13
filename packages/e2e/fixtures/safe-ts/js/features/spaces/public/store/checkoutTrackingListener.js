import { cgwApi as billingApi } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/billing.js";
import { trackEvent } from "../../../../services/analytics/index.js";
import { SAFE_PRO_EVENTS } from "../../../../services/analytics/events/safe-pro.js";
import { groupOffersByPlan } from "../../hooks/billing/paymentLinks.js";
import { pickProps } from "../../components/Plans/planTiers.js";
export const checkoutTrackingListener = (listenerMiddleware) => {
	const endpoints = billingApi?.endpoints;
	// Tests that mock the billing module leave no endpoint to watch.
	if (!endpoints) return;
	listenerMiddleware.startListening({
		matcher: endpoints.billingGetCheckoutUrlV1.matchFulfilled,
		effect: (action, { getState }) => {
			const { spaceId, paymentLinkId } = action.meta.arg.originalArgs;
			const selectLinks = endpoints.billingGetSpacePaymentLinksV1.select({ spaceId });
			// RootState types the shared gateway reducer without the billing tags; the cache entry is the same.
			const links = selectLinks(getState()).data ?? [];
			const offer = groupOffersByPlan(links).flatMap((plan) => plan.offers).find((candidate) => candidate.paymentLinkId === paymentLinkId);
			const plan = offer ? pickProps({
				tier: {
					name: offer.planName,
					billingCycle: offer.billingCycle
				},
				option: { seats: typeof offer.seats === "number" ? offer.seats : null }
			}) : {};
			trackEvent(SAFE_PRO_EVENTS.CHECKOUT_STARTED, plan);
		}
	});
};
