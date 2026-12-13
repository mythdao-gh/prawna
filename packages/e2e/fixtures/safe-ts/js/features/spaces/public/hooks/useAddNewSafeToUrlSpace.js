import { useCallback } from "../../../../stubs/react.js";
import { useSpaceSafesCreateV1Mutation } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { useAppDispatch, useAppSelector } from "../../../../store/index.js";
import { isAuthenticated } from "../../../../store/authSlice.js";
import { showNotification } from "../../../../store/notificationsSlice.js";
import { useUrlSpaceId } from "../../../../hooks/useUrlSpaceId.js";
import { getRtkQueryErrorMessage } from "../../../../utils/rtkQuery.js";
import { refreshSpaceEntitlements } from "../../../../services/entitlements/refreshSpaceEntitlements.js";
import { getQuotaExceededError } from "../../../../@safe-global/utils/services/quotaErrors.js";
import { useIsAdmin } from "./useSpaceMembers.js";
/**
* Adds a newly deployed Safe to the Workspace of the URL. Resolves to that Workspace, or to null
* when the Safe stays outside it: none in the URL, signed out, not an admin, or refused.
*/
export const useAddNewSafeToUrlSpace = () => {
	const dispatch = useAppDispatch();
	const isSignedIn = useAppSelector(isAuthenticated);
	const spaceId = useUrlSpaceId();
	const isAdmin = useIsAdmin(spaceId ?? undefined);
	const [addSafeToSpace] = useSpaceSafesCreateV1Mutation();
	return useCallback(async (chainId, safeAddress) => {
		if (spaceId === null || !isSignedIn) return null;
		if (!isAdmin) {
			dispatch(showNotification({
				message: "Safe created in My accounts. Ask an admin to add it to the Workspace.",
				variant: "info",
				groupKey: "new-safe-space-skipped"
			}));
			return null;
		}
		const result = await addSafeToSpace({
			spaceId,
			createSpaceSafesDto: { safes: [{
				chainId,
				address: safeAddress
			}] }
		});
		if (!result.error) return spaceId;
		const isQuotaRefusal = getQuotaExceededError(result.error) !== undefined;
		if (isQuotaRefusal) refreshSpaceEntitlements(dispatch, spaceId);
		dispatch(showNotification({
			message: `Safe created in My accounts, but not added to the Workspace. ${getRtkQueryErrorMessage(result.error)}`,
			variant: isQuotaRefusal ? "warning" : "error",
			groupKey: "new-safe-space-error"
		}));
		return null;
	}, [
		spaceId,
		isSignedIn,
		isAdmin,
		addSafeToSpace,
		dispatch
	]);
};
