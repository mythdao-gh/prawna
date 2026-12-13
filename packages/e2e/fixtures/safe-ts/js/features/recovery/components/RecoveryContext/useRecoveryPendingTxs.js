import { useEffect, useState } from "../../../../stubs/react.js";
import { RecoveryEvent, recoverySubscribe } from "../../services/recoveryEvents.js";
const pendingStatuses = {
	[RecoveryEvent.PROCESSING_BY_SMART_CONTRACT_WALLET]: null,
	[RecoveryEvent.PROCESSING]: RecoveryEvent.PROCESSING,
	[RecoveryEvent.PROCESSED]: RecoveryEvent.PROCESSED,
	[RecoveryEvent.SUCCESS]: null,
	[RecoveryEvent.REVERTED]: null,
	[RecoveryEvent.FAILED]: null
};
export function useRecoveryPendingTxs() {
	const [pending, setPending] = useState({});
	useEffect(() => {
		const unsubFns = Object.entries(pendingStatuses).map(([event, status]) => recoverySubscribe(event, (detail) => {
			const recoveryTxHash = "recoveryTxHash" in detail && detail.recoveryTxHash;
			if (!recoveryTxHash) {
				return;
			}
			setPending((prev) => {
				if (status === null) {
					const { [recoveryTxHash]: _, ...rest } = prev;
					return rest;
				}
				return {
					...prev,
					[recoveryTxHash]: {
						txType: detail.txType,
						status
					}
				};
			});
		}));
		return () => {
			unsubFns.forEach((unsub) => unsub());
		};
	}, []);
	return pending;
}
