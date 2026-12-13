import { faker } from "../../stubs/@faker-js__faker.js";
import { EMPTY_WORKSPACE_DRAFT } from "../../features/spaces/public/store/workspaceDraftSlice.js";
import { Builder } from "../Builder.js";
/** A name the Workspace name rules accept (3–30 letters). */
export const fakeWorkspaceName = () => faker.string.alpha({ length: {
	min: 3,
	max: 30
} });
/** The CGW ID of a user. */
export const fakeUserId = () => faker.number.int({
	min: 1,
	max: 1e5
});
/** An empty onboarding draft that belongs to a signed-in user and was saved just now. */
export function workspaceDraftBuilder() {
	return Builder.new().with({
		...EMPTY_WORKSPACE_DRAFT,
		ownerId: fakeUserId(),
		updatedAt: Date.now()
	});
}
