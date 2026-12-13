import { AttestationVerificationStatus, CheckEventType, CheckStatus } from "../../@safe-global/utils/features/safenet-checks/index.js";
import { SafenetCheckResult, SafenetUnavailableReason } from "../../services/analytics/mixpanel-events.js";
const NO_RULING_EVENTS = [CheckEventType.ARBITRATION_TIMED_OUT, CheckEventType.DISPUTE_OUT_OF_SCOPE];
const timedOutResult = (events) => events.some(({ type }) => NO_RULING_EVENTS.includes(type)) ? SafenetCheckResult.NO_RULING : SafenetCheckResult.UNAVAILABLE;
const unavailableResult = (reason) => reason === "READ_FAILED" || reason === "WINDOW_UNCERTAIN" ? SafenetCheckResult.UNAVAILABLE : undefined;
export const toSafenetCheckResult = (publicStatus, unavailableReason, events) => {
	switch (publicStatus) {
		case CheckStatus.BENIGN: return SafenetCheckResult.NO_ISSUES;
		case CheckStatus.MALICIOUS: return SafenetCheckResult.RISK_DETECTED;
		case CheckStatus.DISPUTED: return SafenetCheckResult.NO_RULING;
		case CheckStatus.TIMED_OUT: return timedOutResult(events);
		case CheckStatus.UNAVAILABLE: return unavailableResult(unavailableReason);
		case CheckStatus.SUBMITTED:
		case CheckStatus.IN_PROGRESS: return undefined;
		default: {
			const _exhaustive = publicStatus;
			return _exhaustive;
		}
	}
};
const READ_REASONS = {
	READ_FAILED: SafenetUnavailableReason.READ_FAILED,
	WINDOW_UNCERTAIN: SafenetUnavailableReason.NOT_FOUND
};
/** Why an UNAVAILABLE result has no verdict; `undefined` for every other status. */
export const toSafenetUnavailableReason = (publicStatus, unavailableReason, attestationStatus) => {
	// A failed FROST verification reads publicly as TIMED_OUT
	if (publicStatus === CheckStatus.TIMED_OUT) {
		return attestationStatus === AttestationVerificationStatus.INVALID ? SafenetUnavailableReason.SIGNATURE_INVALID : SafenetUnavailableReason.TIMED_OUT;
	}
	if (publicStatus !== CheckStatus.UNAVAILABLE || !unavailableReason) return undefined;
	return READ_REASONS[unavailableReason];
};
