/**
* Workspace members enrol in 2FA implicitly: email and Google sign-ins are always
* forced through an authenticator, wallet (SIWE) sign-ins never are. CGW exposes no
* per-user enrolment status, so the presence of an email on the member's user record
* is what tells the two apart. This holds only while the "OIDC always enrols" policy
* does — real enrolment status would need Management API plumbing.
*/
export let MemberTwoFactorStatus = /* @__PURE__ */ function(MemberTwoFactorStatus) {
	MemberTwoFactorStatus["ACTIVE"] = "ACTIVE";
	MemberTwoFactorStatus["WALLET_SIGN_IN"] = "WALLET_SIGN_IN";
	MemberTwoFactorStatus["INVITE_PENDING"] = "INVITE_PENDING";
	return MemberTwoFactorStatus;
}({});
/** Declined invitees have no meaningful 2FA state, hence `undefined`. */
export const getMemberTwoFactorStatus = (member) => {
	if (member.status === "DECLINED") return undefined;
	if (member.status === "INVITED") return MemberTwoFactorStatus.INVITE_PENDING;
	return member.user.email ? MemberTwoFactorStatus.ACTIVE : MemberTwoFactorStatus.WALLET_SIGN_IN;
};
/**
* Coverage across members who have actually joined; pending and declined invites don't count.
* `walletOnly` is the remainder that _cannot_ enable 2FA at all, because wallet
* (SIWE) sign-ins never go through an authenticator.
*/
export const getTwoFactorCoverage = (members) => {
	const activeMembers = members.filter((member) => member.status === "ACTIVE");
	const enabled = activeMembers.filter((member) => getMemberTwoFactorStatus(member) === MemberTwoFactorStatus.ACTIVE).length;
	return {
		enabled,
		total: activeMembers.length,
		walletOnly: activeMembers.length - enabled
	};
};
