import { faker } from "../../stubs/@faker-js__faker.js";
import { Builder } from "../Builder.js";
export const workspaceNoteBuilder = () => Builder.new().with({
	chainId: faker.string.numeric({ length: {
		min: 1,
		max: 5
	} }),
	safeTxHash: faker.string.hexadecimal({
		length: 64,
		casing: "lower"
	}),
	hidden: false,
	text: faker.lorem.sentence(),
	author: faker.person.fullName(),
	createdAt: faker.date.recent().toISOString(),
	isMine: false
});
/** A note the Workspace's plan no longer covers: CGW sends no text, author or date */
export const hiddenWorkspaceNoteBuilder = () => workspaceNoteBuilder().with({
	hidden: true,
	text: null,
	author: null,
	createdAt: null,
	isMine: false
});
export const workspaceNoteProposalBuilder = () => Builder.new().with({
	spaceId: faker.string.numeric({ length: {
		min: 1,
		max: 6
	} }),
	text: faker.lorem.sentence()
});
