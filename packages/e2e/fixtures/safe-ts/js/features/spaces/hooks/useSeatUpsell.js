import { useIsSafeProEnabled } from "../../../hooks/useIsSafeProEnabled.js";
import { AppRoutes } from "../../../config/routes.js";
import { useSpaceOffers } from "./billing/useSpaceOffers.js";
import { useCurrentSpaceId } from "../public/hooks/useCurrentSpaceId.js";
import { useSpacePlan } from "./useSpacePlan.js";
export const useSeatUpsell = (spaceId) => {
	const currentSpaceId = useCurrentSpaceId();
	const resolvedSpaceId = spaceId === undefined ? currentSpaceId : spaceId;
	const isSafePro = useIsSafeProEnabled();
	const { seats, tierName } = useSpacePlan(resolvedSpaceId);
	const { paidPlans } = useSpaceOffers(resolvedSpaceId);
	const limit = isSafePro ? seats?.quota ?? null : null;
	const upgrade = limit === null ? undefined : paidPlans.flatMap((plan) => plan.offers).filter((offer) => typeof offer.seats === "number" && offer.seats > limit).sort((a, b) => a.seats - b.seats)[0];
	return {
		isSafePro,
		tierName,
		limit,
		upgradePlanName: upgrade?.planName,
		plansHref: resolvedSpaceId ? `${AppRoutes.spaces.plans}?spaceId=${encodeURIComponent(resolvedSpaceId)}` : AppRoutes.welcome.spaces
	};
};
