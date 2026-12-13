import { useCallback, useMemo } from "../../../../stubs/react.js";
import { getMemberDisplayName, useSpaceMembersByStatus } from "./useSpaceMembers.js";
/**
* Resolves a space member's display name by user id. Returns `undefined`
* for users who are no longer (or never were) members.
*/
export const useMemberNameResolver = () => {
	const { activeMembers, invitedMembers } = useSpaceMembersByStatus();
	const nameByUserId = useMemo(() => {
		const map = new Map();
		for (const member of [...activeMembers, ...invitedMembers]) {
			const displayName = getMemberDisplayName(member);
			if (displayName) {
				map.set(member.user.id, displayName);
			}
		}
		return map;
	}, [activeMembers, invitedMembers]);
	return useCallback((userId) => userId === undefined ? undefined : nameByUserId.get(userId), [nameByUserId]);
};
