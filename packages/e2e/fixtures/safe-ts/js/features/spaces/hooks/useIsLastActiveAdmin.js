import { useMemo } from "../../../stubs/react.js";
import { isActiveAdmin, isAdmin, useSpaceMembersByStatus } from "../public/hooks/useSpaceMembers.js";
import { useCurrentMembership } from "../public/hooks/useSpaceMembers.js";
export const useAdminCount = (members) => {
	const { activeMembers } = useSpaceMembersByStatus();
	const membersToUse = members ?? activeMembers;
	return useMemo(() => membersToUse.filter(isAdmin).length, [membersToUse]);
};
export const useIsLastActiveAdmin = () => {
	const adminCount = useAdminCount();
	const currentMembership = useCurrentMembership();
	return adminCount === 1 && !!currentMembership && isActiveAdmin(currentMembership);
};
