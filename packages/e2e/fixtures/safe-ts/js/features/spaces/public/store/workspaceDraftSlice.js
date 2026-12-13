import { createSlice } from "../../../../stubs/@reduxjs__toolkit.js";
import { setUnauthenticated } from "../../../../store/authSlice.js";
export const DRAFT_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1e3;
export const EMPTY_WORKSPACE_DRAFT = {
	ownerId: null,
	updatedAt: null,
	name: "",
	paymentLinkId: null,
	safes: [],
	safeNames: {},
	invites: [],
	surveySelections: {},
	createdSpaceId: null
};
/** Saved more than `DRAFT_MAX_AGE_MS` ago: its Safes and invitees may no longer be right. */
export const isExpiredDraft = (draft, now) => draft.updatedAt !== null && now - draft.updatedAt >= DRAFT_MAX_AGE_MS;
/** A draft counts only for its owner and only while it is fresh; anything else reads as an empty form. */
export const usableDraft = (draft, ownerId, now) => {
	const isOwn = ownerId !== undefined && draft.ownerId === ownerId;
	const isFresh = draft.updatedAt !== null && !isExpiredDraft(draft, now);
	return isOwn && isFresh ? draft : EMPTY_WORKSPACE_DRAFT;
};
export const workspaceDraftSlice = createSlice({
	name: "workspaceDraft",
	initialState: EMPTY_WORKSPACE_DRAFT,
	reducers: {
		updateWorkspaceDraft: {
			reducer: (state, { payload }) => {
				// An expired draft or another user's is not continued: the change starts a new form.
				const base = usableDraft(state, payload.ownerId, payload.updatedAt);
				return {
					...base,
					...payload.changes,
					ownerId: payload.ownerId,
					updatedAt: payload.updatedAt
				};
			},
			prepare: (ownerId, changes) => ({ payload: {
				ownerId,
				changes,
				updatedAt: Date.now()
			} })
		},
		clearWorkspaceDraft: () => EMPTY_WORKSPACE_DRAFT
	},
	// A signed-out or expired session leaves no invitee emails behind on a shared machine.
	extraReducers: (builder) => builder.addCase(setUnauthenticated, () => EMPTY_WORKSPACE_DRAFT)
});
export const { updateWorkspaceDraft, clearWorkspaceDraft } = workspaceDraftSlice.actions;
export const selectStoredWorkspaceDraft = (state) => state[workspaceDraftSlice.name] ?? EMPTY_WORKSPACE_DRAFT;
