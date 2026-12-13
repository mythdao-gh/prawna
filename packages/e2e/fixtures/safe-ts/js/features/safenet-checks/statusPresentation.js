import { Severity } from "../../@safe-global/utils/features/safe-shield/types/index.js";
import { SEVERITY_TO_TITLE } from "../../@safe-global/utils/features/safe-shield/constants.js";
import { CheckStatus, SAFENET_EXPLORER_URL } from "../../@safe-global/utils/features/safenet-checks/index.js";
/**
* UNAVAILABLE has no verdict presentation — see {@link UNAVAILABLE_PRESENTATION},
* which the flow section renders; the details card and audit step render only READ_FAILED.
*/
export const STATUS_PRESENTATION = {
	[CheckStatus.SUBMITTED]: {
		severity: Severity.INFO,
		label: "Submitted",
		copy: "Check submitted to Safenet."
	},
	[CheckStatus.IN_PROGRESS]: {
		severity: Severity.INFO,
		label: "Simulating",
		copy: "Safenet is simulating this transaction."
	},
	[CheckStatus.BENIGN]: {
		severity: Severity.OK,
		label: "No issues found",
		copy: "Safenet found no issues"
	},
	[CheckStatus.MALICIOUS]: {
		severity: Severity.CRITICAL,
		label: "Risk detected",
		copy: "Safenet flagged this address/transaction as malicious"
	},
	[CheckStatus.DISPUTED]: {
		severity: Severity.WARN,
		label: "Under review",
		copy: "A sentinel flagged this transaction, and the dispute is open. Safenet will publish a final ruling."
	},
	[CheckStatus.TIMED_OUT]: {
		severity: Severity.ERROR,
		label: "Check failed",
		copy: "Safenet check is unavailable. You can still continue."
	}
};
/**
* None of the three UNAVAILABLE meanings is a verdict, so all stay neutral: a
* muted icon and the default text colors, never error or warning ones. No
* severity field: these states have no verdict to color from.
*/
export const UNAVAILABLE_PRESENTATION = {
	NO_CHECK: {
		label: "Not checked",
		copy: "No Safenet check was requested for this transaction."
	},
	READ_FAILED: {
		label: "Couldn't read Safenet status",
		copy: "We couldn't reach Safenet to read this check. We'll keep trying. You can still continue."
	},
	// Found nothing where it looked, which never proves that no check was requested.
	WINDOW_UNCERTAIN: {
		label: "Safenet status unknown",
		copy: "We couldn't confirm whether Safenet checked this transaction. You can still continue."
	}
};
/** Shown before the first signature, while no check exists yet. */
export const SAFENET_ABOUT = "Independent sentinels simulate this transaction and check it against Safenet's security rules.";
export const PRE_CHECK_COPY = {
	multisig: "The check starts after you sign. The next signer will see the result.",
	single: "The check starts after you sign. Execute from the queue once it's in.",
	executeNow: "The check starts after you sign. Choose \"No, later\" to see the result before executing."
};
export const CHIP_VARIANT = {
	[CheckStatus.SUBMITTED]: "info",
	[CheckStatus.IN_PROGRESS]: "info",
	[CheckStatus.BENIGN]: "positive",
	[CheckStatus.MALICIOUS]: "negative",
	[CheckStatus.DISPUTED]: "warning",
	[CheckStatus.TIMED_OUT]: "warning"
};
export const STALE_NOTE = "Status may be out of date.";
export const MULTIPLE_RULES_TITLE = "Risks detected";
/** A risk that cites only warning rules takes Safe Shield's warning title, as its header does. */
export const WARNING_RISK_LABEL = SEVERITY_TO_TITLE[Severity.WARN];
export const SAFENET_DOCS_URL = "https://docs.safefoundation.org/safenet";
/** The check's page on the Safenet explorer — per-sentinel detail, not proof of a verdict. */
export const getSafenetExplorerUrl = (chainId, safeTxHash) => `${SAFENET_EXPLORER_URL}/#/safeTx?chainId=${chainId}&safeTxHash=${safeTxHash}`;
/**
* What the flow section renders, or `undefined` for the states it must skip:
* an unresolved first read, and a pinned verdict whose snapshot a failed
* refetch dropped (the next poll restores it).
*/
export const resolvePresentation = (publicStatus, unavailableReason, hasSnapshot) => {
	if (publicStatus === CheckStatus.UNAVAILABLE) {
		if (!unavailableReason) return undefined;
		return {
			...UNAVAILABLE_PRESENTATION[unavailableReason],
			severity: Severity.INFO,
			muted: true
		};
	}
	if (!hasSnapshot) return undefined;
	return {
		...STATUS_PRESENTATION[publicStatus],
		muted: false
	};
};
