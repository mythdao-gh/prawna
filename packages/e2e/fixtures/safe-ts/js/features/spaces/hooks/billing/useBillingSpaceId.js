import { useAppSelector } from "../../../../store/index.js";
import { isAuthenticated } from "../../../../store/authSlice.js";
import { useIsSafeProEnabled } from "../../../../hooks/useIsSafeProEnabled.js";
import { useCurrentSpaceId } from "../../public/hooks/useCurrentSpaceId.js";
/** The space the billing queries may run for, or null while they must stay skipped (flag off, signed out, no space). */
export const useBillingSpaceId = (spaceId) => {
	const currentSpaceId = useCurrentSpaceId();
	const isSignedIn = useAppSelector(isAuthenticated);
	const isSafePro = useIsSafeProEnabled();
	const resolved = spaceId === undefined ? currentSpaceId : spaceId;
	return isSafePro && isSignedIn && resolved ? resolved : null;
};
