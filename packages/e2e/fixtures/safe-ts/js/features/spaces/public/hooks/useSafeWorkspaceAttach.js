import { useEffect, useRef } from "../../../../stubs/react.js";
import { useRouter } from "../../../../stubs/next.js";
import useChainId from "../../../../hooks/useChainId.js";
import { useSafeAddressFromUrl } from "../../../../hooks/useSafeAddressFromUrl.js";
import { useSafeWorkspacePicker } from "../../../../hooks/useSafeWorkspacePicker.js";
import { useAddUrlSpaceId, useIsSafeRoute, useIsWorkspaceSessionPending } from "./useSafeWorkspaceCheck.js";
/** The Workspace pick for a Safe page whose URL has no `spaceId`, for a signed-in user. */
export const useSafePageWorkspacePick = () => {
	const { query } = useRouter();
	const isSafeRoute = useIsSafeRoute();
	const isSessionPending = useIsWorkspaceSessionPending();
	const chainId = useChainId();
	const safeAddress = useSafeAddressFromUrl();
	const safeKey = isSafeRoute && chainId && safeAddress ? `${chainId}:${safeAddress}` : undefined;
	const isEnabled = safeKey !== undefined && query.spaceId === undefined && !isSessionPending;
	const pickWorkspace = useSafeWorkspacePicker(isEnabled);
	return {
		safeKey,
		pick: isEnabled ? pickWorkspace(chainId, safeAddress) : undefined
	};
};
/**
* On a Safe page without a `spaceId`, adds the Workspace of the Safe when the pick needs no user choice.
* Acts once per visit to a Safe, so an id that the user or useSafeWorkspaceCheck removes stays removed.
*/
export const useSafeWorkspaceAttach = () => {
	const { safeKey, pick } = useSafePageWorkspacePick();
	const addUrlSpaceId = useAddUrlSpaceId();
	const attachedSafe = useRef(undefined);
	useEffect(() => {
		// Another Safe, or a page without one, ends the visit
		if (attachedSafe.current !== safeKey) attachedSafe.current = undefined;
		if (attachedSafe.current !== undefined || pick?.kind !== "one") return;
		attachedSafe.current = safeKey;
		addUrlSpaceId(pick.spaceId);
	}, [
		pick,
		safeKey,
		addUrlSpaceId
	]);
};
