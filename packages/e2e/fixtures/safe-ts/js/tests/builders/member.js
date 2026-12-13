import { Builder } from "../Builder.js";
export function memberUserBuilder() {
	return Builder.new().with({
		id: 11,
		status: "ACTIVE",
		email: null,
		address: null
	});
}
export function memberBuilder() {
	return Builder.new().with({
		id: 1,
		role: "MEMBER",
		status: "ACTIVE",
		name: "Alice",
		alias: null,
		invitedBy: null,
		createdAt: "2026-04-22T00:00:00.000Z",
		updatedAt: "2026-04-22T00:00:00.000Z",
		user: memberUserBuilder().build()
	});
}
