import { AppRoutes } from "../../config/routes.js";
import { withSpaceId } from "../../hooks/useUrlSpaceId.js";
import { MixpanelEventParams, UpgradeFeature } from "../../services/analytics/mixpanel-events.js";
/** "You" for the caller's own note; undefined once the author has left the Workspace */
export const getNoteAuthor = (note) => note.isMine ? "You" : note.author ?? undefined;
export const getNoteCreatedAt = (note) => {
	const createdAt = note.createdAt ? Date.parse(note.createdAt) : Number.NaN;
	return Number.isNaN(createdAt) ? undefined : createdAt;
};
export const getPlansHref = (spaceId) => ({
	pathname: AppRoutes.spaces.plans,
	query: withSpaceId({}, spaceId)
});
/** The properties of every Workspace note event, without Workspace Pro where it is unknown: never the note's text or the Safe's address */
export const noteEventProps = (chainId, isWorkspacePro) => ({
	[MixpanelEventParams.CHAIN_ID]: chainId,
	...isWorkspacePro !== undefined && { [MixpanelEventParams.WORKSPACE_PRO]: isWorkspacePro }
});
/** A locked note field or hidden note: shown to a Workspace whose plan has no notes, or to a Safe outside any Workspace */
export const notesUpgradePrompt = (location, chainId, isWorkspacePro) => ({
	[MixpanelEventParams.FEATURE]: UpgradeFeature.WORKSPACE_NOTES,
	[MixpanelEventParams.LOCATION]: location,
	...noteEventProps(chainId, isWorkspacePro)
});
