import { createContext, useCallback, useContext } from "../../../../stubs/react.js";
import { FEATURES } from "../../../../@safe-global/utils/utils/chains.js";
import { useHasFeature } from "../../../../hooks/useChains.js";
import { useCurrentSpaceId } from "../../../spaces/public/hooks/useCurrentSpaceId.js";
export const WorkspaceNoteDraftContext = createContext({
	getDraft: () => "",
	setDraft: () => {}
});
/** The note being written in the current tx flow; outside a flow it reads empty and drops writes */
export const useWorkspaceNoteDraft = () => useContext(WorkspaceNoteDraftContext);
/** Reads the note to send at proposal time; undefined with the flag off, outside a Workspace, or when empty */
export const useGetWorkspaceNoteProposal = () => {
	const isEnabled = useHasFeature(FEATURES.WORKSPACE_NOTES) === true;
	const spaceId = useCurrentSpaceId();
	const { getDraft } = useWorkspaceNoteDraft();
	return useCallback(() => {
		const text = getDraft().trim();
		return isEnabled && spaceId && text ? {
			spaceId,
			text
		} : undefined;
	}, [
		isEnabled,
		spaceId,
		getDraft
	]);
};
