import { useMembersRenewInviteV1Mutation } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { useCurrentSpaceId } from "../../public/hooks/useCurrentSpaceId.js";
import { useAppDispatch } from "../../../../store/index.js";
import { showNotification } from "../../../../store/notificationsSlice.js";
import { getRtkQueryErrorMessage } from "../../../../utils/rtkQuery.js";
import { isElevationRequiredError } from "../../../oidc-auth/public/utils/elevation.js";
/**
* Renew a pending invitation (resends the email for email invites).
* Shared by the desktop renew button and the mobile actions menu.
*/
const useRenewInvite = (member) => {
	const spaceId = useCurrentSpaceId();
	const dispatch = useAppDispatch();
	const [renewInvite, { isLoading }] = useMembersRenewInviteV1Mutation();
	const handleRenew = async () => {
		if (!spaceId) return;
		const { error } = await renewInvite({
			spaceId,
			userId: member.user.id
		});
		if (isElevationRequiredError(error)) return;
		if (error) {
			dispatch(showNotification({
				message: getRtkQueryErrorMessage(error) || "Failed to renew the invitation. Please try again.",
				variant: "error",
				groupKey: "renew-invite-error"
			}));
			return;
		}
		dispatch(showNotification({
			message: `Invitation renewed for ${member.name}`,
			variant: "success",
			groupKey: "renew-invite-success"
		}));
	};
	return {
		renewInvite: handleRenew,
		isLoading
	};
};
export default useRenewInvite;
