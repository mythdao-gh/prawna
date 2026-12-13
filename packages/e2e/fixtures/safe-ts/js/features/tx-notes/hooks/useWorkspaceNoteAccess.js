import { useMemo } from "../../../stubs/react.js";
import { useSpacesGetOneV1Query } from "../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { sameAddress } from "../../../@safe-global/utils/utils/addresses.js";
import useSafeInfo from "../../../hooks/useSafeInfo.js";
import { useAppSelector } from "../../../store/index.js";
import { isAuthenticated } from "../../../store/authSlice.js";
import { useCurrentSpaceId } from "../../spaces/public/hooks/useCurrentSpaceId.js";
import { useSpaceFeatureGrant } from "../../spaces/public/hooks/useSpaceFeatureGrant.js";
import { useSpaceMembersByStatus } from "../../spaces/public/hooks/useSpaceMembers.js";
import { useIsWorkspaceSessionPending } from "../../spaces/public/hooks/useSafeWorkspaceCheck.js";
import { WORKSPACE_NOTES_ENTITLEMENT } from "../constants.js";
const DEFAULT_WORKSPACE_NAME = "your Workspace";
const DEFAULT_PLAN_NAME = "Free";
/** Owners no active member signs in with. A member's other wallets are unknown here, so they count as outside. */
export const countOutsideSigners = (owners, activeMembers) => {
	// The caller is always an active member: none means the members have not loaded
	if (activeMembers.length === 0) return 0;
	return owners.filter((owner) => !activeMembers.some((member) => member.user.address && sameAddress(member.user.address, owner.value))).length;
};
/** What the current user can do with a Workspace note on the open Safe; undefined until that is known. */
export const useWorkspaceNoteAccess = () => {
	const spaceId = useCurrentSpaceId();
	const isSignedIn = useAppSelector(isAuthenticated);
	const isSessionPending = useIsWorkspaceSessionPending();
	const { isGranted, isError: isGrantUnknown, planName } = useSpaceFeatureGrant(spaceId, WORKSPACE_NOTES_ENTITLEMENT);
	const { currentData: space } = useSpacesGetOneV1Query({ id: spaceId ?? "" }, { skip: !isSignedIn || !spaceId });
	const { activeMembers } = useSpaceMembersByStatus();
	const { safe } = useSafeInfo();
	const outsideSigners = useMemo(() => countOutsideSigners(safe.owners, activeMembers), [safe.owners, activeMembers]);
	const details = {
		spaceId,
		workspaceName: space?.name ?? DEFAULT_WORKSPACE_NAME,
		planName: planName ?? DEFAULT_PLAN_NAME,
		outsideSigners
	};
	if (!spaceId) return {
		access: "noWorkspace",
		...details
	};
	if (isSessionPending) return undefined;
	if (!isSignedIn) return {
		access: "signedOut",
		...details
	};
	// CGW checks the plan before it proposes, and a refused note is proposed without it
	if (isGrantUnknown) return {
		access: "ready",
		...details
	};
	if (isGranted === undefined) return undefined;
	return {
		access: isGranted ? "ready" : "lockedPlan",
		...details
	};
};
