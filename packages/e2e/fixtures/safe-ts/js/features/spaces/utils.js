import { format, isToday, isValid, isYesterday } from "../../stubs/date-fns.js";
import { MemberStatus } from "./public/hooks/useSpaceMembers.js";
import { MemberRole } from "./memberRole.js";
// TODO: Currently also checks for 404 because the /v1/spaces/<orgId> endpoint does not return 401
export const isUnauthorized = (error) => {
	return error && "status" in error && (error.status === 401 || error.status === 404);
};
export const filterSpacesByStatus = (currentUser, spaces, status) => {
	return spaces.filter((space) => {
		return space.members.some((member) => member.user.id === currentUser?.id && member.status === status);
	});
};
export const getInvitedByName = (space, currentUserId) => space?.members.find((member) => member.user.id === currentUserId)?.invitedByName;
export const getNonDeclinedSpaces = (currentUser, spaces) => {
	const pendingInvites = filterSpacesByStatus(currentUser, spaces || [], MemberStatus.INVITED);
	const activeSpaces = filterSpacesByStatus(currentUser, spaces || [], MemberStatus.ACTIVE);
	return [...pendingInvites, ...activeSpaces];
};
export const mapSpaceContactsToAddressBookState = (spaceContacts) => {
	const addressBooks = {};
	for (const contact of spaceContacts) {
		for (const chainId of contact.chainIds) {
			if (!addressBooks[chainId]) {
				addressBooks[chainId] = {};
			}
			addressBooks[chainId][contact.address] = contact.name;
		}
	}
	return addressBooks;
};
/**
* Check if a user is an active admin of a space based on the members array
* @param members - Array of members from GetSpaceResponse
* @param userId - The user ID to check
*/
export const isUserActiveAdmin = (members, userId) => {
	if (!userId) return false;
	const membership = members.find((member) => member.user.id === userId);
	return !!membership && membership.role === MemberRole.ADMIN && membership.status === MemberStatus.ACTIVE;
};
/**
* Formats an ISO date string as a relative day label with time,
* e.g. "Today at 9:41 AM", "Yesterday at 9:41 AM" or "Jun 11 at 9:41 AM".
* Returns an empty string for missing or unparsable input.
*/
export function formatDate(dateStr) {
	if (!dateStr) return "";
	const date = new Date(dateStr);
	if (!isValid(date)) return "";
	const timeStr = format(date, "p");
	if (isToday(date)) {
		return `Today at ${timeStr}`;
	}
	if (isYesterday(date)) {
		return `Yesterday at ${timeStr}`;
	}
	return `${format(date, "MMM d")} at ${timeStr}`;
}
export function getChainIdsParam(safes) {
	return Array.from(new Set(safes.map((safe) => safe.chainId))).join(",");
}
export const toChainInfos = (chainIds, configs) => chainIds.map((chainId) => {
	const chain = configs.find((config) => config.chainId === chainId);
	return chain ? {
		chainId,
		chainName: chain.chainName,
		chainLogoUri: chain.chainLogoUri ?? null,
		shortName: chain.shortName
	} : {
		chainId,
		chainName: chainId,
		chainLogoUri: null,
		shortName: chainId
	};
});
