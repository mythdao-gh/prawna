import { toPlanStatus } from "../../hooks/billing/subscription.js";
import { useIsAdmin } from "./useSpaceMembers.js";
import { useSpacePlan } from "../../hooks/useSpacePlan.js";
/** The plan state Mixpanel stamps on every event inside a Workspace; null until the plan is known. */
export const useSpacePlanState = (spaceId) => {
	const { status, tierName, isLoading, isUninitialized } = useSpacePlan(spaceId);
	const isAdmin = useIsAdmin(spaceId ?? undefined);
	if (!spaceId || isLoading || isUninitialized) return null;
	return {
		status: toPlanStatus(status),
		tier: tierName?.toLowerCase() ?? "none",
		role: isAdmin ? "admin" : "member"
	};
};
