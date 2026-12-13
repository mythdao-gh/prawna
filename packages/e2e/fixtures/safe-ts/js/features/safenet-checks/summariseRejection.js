import { Severity } from "../../@safe-global/utils/features/safe-shield/types/index.js";
import { AttestationVerificationStatus, CheckEventType, CheckStatus } from "../../@safe-global/utils/features/safenet-checks/index.js";
import { isSafenetRuleId, SAFENET_RULE_IDS, SAFENET_RULES } from "./rejectionRules.js";
const isReveal = (event) => event.type === CheckEventType.SENTINEL_REVEALED;
/** Folds the sentinel reveals of one check into the rules they cite and the "N of M" count. */
export const summariseRejection = (events) => {
	// Events arrive sorted by (block, logIndex), so the latest reveal per sentinel wins.
	const votes = new Map();
	for (const event of events) {
		if (isReveal(event)) votes.set(event.sentinel.toLowerCase(), event);
	}
	const citations = new Map();
	let flagged = 0;
	let unrecognised = false;
	for (const vote of votes.values()) {
		if (vote.approved) continue;
		flagged++;
		const reason = vote.reason.trim();
		if (isSafenetRuleId(reason)) {
			citations.set(reason, (citations.get(reason) ?? 0) + 1);
		} else {
			unrecognised = true;
		}
	}
	const rules = [...citations.entries()].map(([id, citedBy]) => ({
		id,
		citedBy,
		...SAFENET_RULES[id]
	})).sort((a, b) => b.citedBy - a.citedBy || SAFENET_RULE_IDS.indexOf(a.id) - SAFENET_RULE_IDS.indexOf(b.id));
	return {
		rules,
		flagged,
		revealed: votes.size,
		unrecognised
	};
};
/** "3 of 4 sentinels flagged this." — null when no sentinel revealed a vote. */
export const formatFlaggedCount = ({ flagged, revealed }) => revealed > 0 ? `${flagged} of ${revealed} ${revealed === 1 ? "sentinel" : "sentinels"} flagged this.` : null;
/** A warning only when every reason is a known warning rule; an unknown or missing reason stays a threat. */
export const rejectionSeverity = ({ rules, unrecognised }) => rules.length > 0 && !unrecognised && rules.every((rule) => rule.severity === Severity.WARN) ? Severity.WARN : Severity.CRITICAL;
/** A risk that cites only warning rules shows orange on every surface, as in Safe Shield; R-4.6 stays red. */
export const isWarningRisk = (publicStatus, summary) => publicStatus === CheckStatus.MALICIOUS && rejectionSeverity(summary) === Severity.WARN;
/** Checked in order: the furthest step a check reached names what is missing. */
const FAILURE_REASONS = [
	[[CheckEventType.DISPUTE_OUT_OF_SCOPE], "Safenet gave no ruling because this transaction is out of scope."],
	[[CheckEventType.ARBITRATION_TIMED_OUT], "Sentinels disagreed, and the dispute got no final ruling."],
	[[CheckEventType.DISPUTE_RESOLVED, CheckEventType.ORACLE_RESULT], "Sentinels voted, but the validators did not sign the result in time."],
	[[CheckEventType.DISPUTE_TRIGGERED], "Sentinels disagreed. The dispute is open."],
	[[CheckEventType.SENTINEL_REVEALED], "Not enough sentinels voted before the deadline."]
];
/** Why a check has no verdict: the lifecycle step it never got past, or the dispute it still waits on. */
export const explainFailure = ({ events, attestation }) => {
	if (attestation.status === AttestationVerificationStatus.INVALID) {
		return "The validators' signature could not be verified.";
	}
	const seen = new Set(events.map(({ type }) => type));
	const match = FAILURE_REASONS.find(([types]) => types.some((type) => seen.has(type)));
	return match ? match[1] : "No sentinel voted before the deadline.";
};
