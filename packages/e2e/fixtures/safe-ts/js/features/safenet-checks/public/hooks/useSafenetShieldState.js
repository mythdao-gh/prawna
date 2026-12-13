import { Severity } from "../../../../@safe-global/utils/features/safe-shield/types/index.js";
import { SEVERITY_TO_TITLE } from "../../../../@safe-global/utils/features/safe-shield/constants.js";
import { CheckStatus } from "../../../../@safe-global/utils/features/safenet-checks/index.js";
import { rejectionSeverity, summariseRejection } from "../../summariseRejection.js";
import { useFlowSafenetCheck } from "../../useFlowSafenetCheck.js";
// Shared instances keep the count's identity stable across renders.
const NOT_COUNTED = {
	shown: false,
	passed: false
};
const NOT_PASSED = {
	shown: true,
	passed: false
};
const PASSED = {
	shown: true,
	passed: true
};
const OFF = {
	check: NOT_COUNTED,
	risk: undefined
};
// A locked row counts as a check that never passes, like the other locked Pro rows.
const LOCKED = {
	...OFF,
	check: NOT_PASSED
};
const RISK = {
	[Severity.CRITICAL]: {
		severity: Severity.CRITICAL,
		title: SEVERITY_TO_TITLE[Severity.CRITICAL]
	},
	[Severity.WARN]: {
		severity: Severity.WARN,
		title: SEVERITY_TO_TITLE[Severity.WARN]
	}
};
// A risk reads as severe as the rules sentinels cited; without them it stays a threat.
const riskOf = ({ publicStatus, snapshot }) => {
	if (publicStatus !== CheckStatus.MALICIOUS) return undefined;
	return RISK[snapshot ? rejectionSeverity(summariseRejection(snapshot.events)) : Severity.CRITICAL];
};
// UNAVAILABLE states carry no verdict, so they stay out of the count.
const fromCheck = (check) => ({
	check: check.publicStatus === CheckStatus.UNAVAILABLE ? NOT_COUNTED : check.publicStatus === CheckStatus.BENIGN ? PASSED : NOT_PASSED,
	risk: riskOf(check)
});
/** Safenet reads in the open list while SAFE_PRO is off, and in the Pro block only with Pro features. */
export const useSafenetShieldState = ({ enabled, isSafePro, hasProFeatures }) => {
	const isOpen = enabled && (!isSafePro || hasProFeatures);
	const { safeTxHash, check } = useFlowSafenetCheck(isOpen);
	if (!isOpen) return enabled ? LOCKED : OFF;
	if (!safeTxHash) return OFF;
	return fromCheck(check);
};
