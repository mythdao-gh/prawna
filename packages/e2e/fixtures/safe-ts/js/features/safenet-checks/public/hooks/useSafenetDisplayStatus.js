import { CheckStatus } from "../../../../@safe-global/utils/features/safenet-checks/index.js";
import { useSafenetCheck } from "../../../../@safe-global/utils/features/safenet-checks/hooks/index.js";
import useSafeInfo from "../../../../hooks/useSafeInfo.js";
/**
* The check status as every Safenet surface renders it. `null` means render
* nothing: no check observed, the first read still in flight, or no snapshot
* for a verdict — a session-pinned verdict alone never renders, the refetch
* restores its snapshot within one poll.
*/
export const useSafenetDisplayStatus = (safeTxHash, timestampMs) => {
	const { safe, safeAddress } = useSafeInfo();
	const { publicStatus, snapshot, unavailableReason } = useSafenetCheck(safeTxHash, timestampMs, {
		chainId: safe.chainId,
		safeAddress
	});
	if (publicStatus === CheckStatus.UNAVAILABLE) {
		return unavailableReason === "READ_FAILED" ? {
			publicStatus,
			unavailableReason
		} : null;
	}
	return snapshot ? {
		publicStatus,
		snapshot
	} : null;
};
