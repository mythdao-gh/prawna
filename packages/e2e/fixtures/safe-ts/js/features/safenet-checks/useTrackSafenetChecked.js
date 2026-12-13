import { useEffect } from "../../stubs/react.js";
import { trackSafenetChecked } from "./trackSafenetChecked.js";
export const useTrackSafenetChecked = ({ identity, publicStatus, unavailableReason, attestationStatus, events, snapshotTxHash, signerRole, location, isShown }) => {
	const { chainId, safeAddress, safeTxHash } = identity;
	useEffect(() => {
		if (!isShown || !publicStatus || !safeTxHash) return;
		if (snapshotTxHash && snapshotTxHash.toLowerCase() !== safeTxHash.toLowerCase()) return;
		trackSafenetChecked({
			identity: {
				chainId,
				safeAddress,
				safeTxHash
			},
			publicStatus,
			unavailableReason,
			attestationStatus,
			events: events ?? [],
			signerRole,
			location
		});
	}, [
		isShown,
		chainId,
		safeAddress,
		safeTxHash,
		snapshotTxHash,
		publicStatus,
		unavailableReason,
		attestationStatus,
		events,
		signerRole,
		location
	]);
};
