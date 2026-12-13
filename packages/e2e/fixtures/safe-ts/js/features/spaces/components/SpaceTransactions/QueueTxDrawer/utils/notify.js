import { sameAddress } from "../../../../../../@safe-global/utils/utils/addresses.js";
import { getMemberDisplayName } from "../../../../public/hooks/useSpaceMembers.js";
/** Undefined for a signer who isn't a Workspace member */
export const getNotify = (args) => {
	const member = args.members.find(({ user }) => !!user.address && sameAddress(user.address, args.address));
	if (!member) return undefined;
	const name = getMemberDisplayName(member);
	if (!member.user.email) return { reason: `${name} has no email in this Workspace, so we can't notify them.` };
	const subject = `Your signature is needed: ${args.title}`;
	const body = `Hi ${name},\n\nThis transaction needs your signature:\n${args.link}`;
	return { href: `mailto:${encodeURIComponent(member.user.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}` };
};
export const withNotify = (signatures, notify) => ({
	...signatures,
	rows: signatures.rows.map((row) => row.status === "needed" && !row.you ? {
		...row,
		notify: notify(row.signer.address)
	} : row)
});
