import { FEATURES } from "../../../../../@safe-global/utils/utils/chains.js";
import { useWorkspaceLock } from "../../../hooks/useWorkspaceLock.js";
import { useIsCheckoutReturnUrl } from "../../../hooks/billing/useIsCheckoutReturnUrl.js";
import { useIsActiveMember } from "../../../public/hooks/useSpaceMembers.js";
import { useHasFeature } from "../../../../../hooks/useChains.js";
import { useIsSpaceRoute } from "../../../../../hooks/useIsSpaceRoute.js";
import { useIsBelowMd } from "../../../../../hooks/useMediaQuery.js";
export const useCanShowWorkspaceTour = () => {
	const isEnabled = useHasFeature(FEATURES.WORKSPACE_TOUR) === true;
	const isSpaceRoute = useIsSpaceRoute();
	const isActiveMember = useIsActiveMember();
	const isSidebarHidden = useIsBelowMd();
	const lock = useWorkspaceLock();
	const isUnlocked = !lock.isResolving && !lock.isError && !lock.isLocked;
	// The checkout confirmation mounts with the lazy page, too late for the overlay queue to rank it first
	const isConfirmingCheckout = useIsCheckoutReturnUrl();
	return isEnabled && isSpaceRoute && isActiveMember && !isSidebarHidden && isUnlocked && !isConfirmingCheckout;
};
