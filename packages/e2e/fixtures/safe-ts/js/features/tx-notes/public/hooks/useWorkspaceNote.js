import { useMemo } from "../../../../stubs/react.js";
import { skipToken } from "../../../../stubs/@reduxjs__toolkit__query.js";
import { useSpaceTransactionsGetNotesV1Query } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { FEATURES } from "../../../../@safe-global/utils/utils/chains.js";
import { useHasFeature } from "../../../../hooks/useChains.js";
import useChainId from "../../../../hooks/useChainId.js";
import { useAppSelector } from "../../../../store/index.js";
import { isAuthenticated } from "../../../../store/authSlice.js";
import { isMultisigDetailedExecutionInfo } from "../../../../utils/transaction-guards.js";
import { useCurrentSpaceId } from "../../../spaces/public/hooks/useCurrentSpaceId.js";
/** The Workspace note of a multisig transaction, from the URL's Workspace; undefined when absent or unreadable */
export const useWorkspaceNote = (txDetails) => {
	const isEnabled = useHasFeature(FEATURES.WORKSPACE_NOTES) === true;
	const isSignedIn = useAppSelector(isAuthenticated);
	const spaceId = useCurrentSpaceId();
	const chainId = useChainId();
	const safeTxHash = isMultisigDetailedExecutionInfo(txDetails?.detailedExecutionInfo) ? txDetails.detailedExecutionInfo.safeTxHash : undefined;
	const noteRef = useMemo(() => isEnabled && isSignedIn && spaceId && chainId && safeTxHash ? {
		spaceId,
		chainId,
		safeTxHash
	} : undefined, [
		isEnabled,
		isSignedIn,
		spaceId,
		chainId,
		safeTxHash
	]);
	const { currentData } = useSpaceTransactionsGetNotesV1Query(noteRef ? {
		spaceId: noteRef.spaceId,
		chainId: noteRef.chainId,
		safeTxHashes: noteRef.safeTxHash
	} : skipToken);
	const note = noteRef ? currentData?.notes.find((candidate) => candidate.safeTxHash.toLowerCase() === noteRef.safeTxHash.toLowerCase()) : undefined;
	return {
		note,
		noteRef
	};
};
