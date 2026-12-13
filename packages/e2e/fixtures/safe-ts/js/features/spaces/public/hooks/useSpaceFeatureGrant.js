import { useSpaceEntitlements } from "../../hooks/billing/useSpaceEntitlements.js";
import { useBillingSpaceId } from "../../hooks/billing/useBillingSpaceId.js";
/** Whether the Workspace's plan grants `feature`. False when no plan can be read: signed out, SAFE_PRO off, no Workspace. */
export const useSpaceFeatureGrant = (spaceId, feature) => {
	const billingSpaceId = useBillingSpaceId(spaceId);
	const { isEntitled, isLoading, isUninitialized, isError, plan } = useSpaceEntitlements(spaceId);
	if (!billingSpaceId) return {
		isGranted: false,
		isError: false,
		hasBillingSpace: false,
		planName: undefined
	};
	if (isError) return {
		isGranted: undefined,
		isError: true,
		hasBillingSpace: true,
		planName: undefined
	};
	if (isLoading || isUninitialized) return {
		isGranted: undefined,
		isError: false,
		hasBillingSpace: true,
		planName: undefined
	};
	return {
		isGranted: isEntitled(feature),
		isError: false,
		hasBillingSpace: true,
		planName: plan?.name ?? undefined
	};
};
