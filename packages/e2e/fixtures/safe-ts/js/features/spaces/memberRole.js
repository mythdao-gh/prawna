export let MemberRole = /* @__PURE__ */ function(MemberRole) {
	MemberRole["ADMIN"] = "ADMIN";
	MemberRole["MEMBER"] = "MEMBER";
	return MemberRole;
}({});
/** The role as the gateway sends it. */
export const toMemberRole = (role) => role === "ADMIN" ? MemberRole.ADMIN : MemberRole.MEMBER;
