import { useHasFeature } from "../../../../hooks/useChains.js";
import { useIsSafeProEnabled } from "../../../../hooks/useIsSafeProEnabled.js";
import { AppRoutes } from "../../../../config/routes.js";
import { useAppSelector } from "../../../../store/index.js";
import { isAuthenticated } from "../../../../store/authSlice.js";
import { useSpaceEntitlements } from "../../hooks/billing/useSpaceEntitlements.js";
import { useCurrentSpaceId } from "./useCurrentSpaceId.js";
/** The entitlement that unlocks creating proposers and spending limits. */
const POLICIES_ENTITLEMENT = "policies";
/**
* Blocks the gated action while SAFE_PRO and its `gatingFlag` are both on and the active Workspace's plan does not
* grant policies, whichever Safe is open. With either flag off nothing changes.
*/
export const usePlanGate = (gatingFlag) => {
	const isSafeProEnabled = useIsSafeProEnabled();
	const isGatingFlagEnabled = useHasFeature(gatingFlag) === true;
	const isGateActive = isSafeProEnabled && isGatingFlagEnabled;
	const isSignedIn = useAppSelector(isAuthenticated);
	const activeSpaceId = useCurrentSpaceId();
	const { isEntitled, isLoading: isEntitlementsLoading } = useSpaceEntitlements(isGateActive ? activeSpaceId : null);
	return {
		mustUpgradeToSafePro: isGateActive && !isEntitlementsLoading && !isEntitled(POLICIES_ENTITLEMENT),
		isLoading: isGateActive && isEntitlementsLoading,
		showProTag: isGateActive && isSignedIn,
		upgradeHref: activeSpaceId ? {
			pathname: AppRoutes.spaces.plans,
			query: { spaceId: activeSpaceId }
		} : AppRoutes.welcome.spaces
	};
};
