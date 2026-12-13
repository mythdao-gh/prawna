import { formatTimeUntil, formatUtcDayTime } from "../../../../../utils/utils/date.js";
export const ALLOWLIST_CHANGE_LABEL = {
	setup: "Setup",
	edit: "Edit",
	removal: "Removal",
	"guard-removal": "Guard removal"
};
const PENDING = {
	label: "Pending",
	variant: "warning",
	countsSignatures: true
};
const READY_TO_EXECUTE = {
	label: "Ready to execute",
	variant: "info"
};
const IN_DELAY = {
	label: "In delay",
	variant: "warning"
};
const READY_TO_APPLY = {
	label: "Ready to apply",
	variant: "info"
};
const APPLY_PENDING = {
	label: "Apply pending",
	variant: "warning",
	countsSignatures: true
};
const APPLY_READY_TO_EXECUTE = {
	label: "Apply ready to execute",
	variant: "info"
};
const EXPIRED = {
	label: "Expired",
	variant: "secondary"
};
export const ALLOWLIST_STATUS = {
	"setup-pending": PENDING,
	"setup-ready-to-execute": READY_TO_EXECUTE,
	processing: {
		label: "Processing",
		variant: "warning"
	},
	active: {
		label: "Active",
		variant: "success"
	},
	"edit-pending": PENDING,
	"edit-ready-to-execute": READY_TO_EXECUTE,
	"edit-in-delay": IN_DELAY,
	"edit-ready-to-apply": READY_TO_APPLY,
	"edit-apply-pending": APPLY_PENDING,
	"edit-apply-ready-to-execute": APPLY_READY_TO_EXECUTE,
	"edit-expired": EXPIRED,
	"removal-pending": PENDING,
	"removal-ready-to-execute": READY_TO_EXECUTE,
	"removal-in-delay": IN_DELAY,
	"removal-ready-to-apply": READY_TO_APPLY,
	"removal-apply-pending": APPLY_PENDING,
	"removal-apply-ready-to-execute": APPLY_READY_TO_EXECUTE,
	"removal-expired": EXPIRED,
	"guard-removal-pending": PENDING,
	"guard-removal-ready-to-execute": READY_TO_EXECUTE,
	unenforced: {
		label: "Not enforced",
		variant: "secondary"
	},
	failed: {
		label: "Failed",
		variant: "destructive"
	}
};
/** `Pending · 1/2`. */
export const formatAllowlistStatus = (state, signatures) => {
	const { label, countsSignatures } = ALLOWLIST_STATUS[state];
	return countsSignatures && signatures ? `${label} · ${signatures.signed}/${signatures.required}` : label;
};
export const awaitingSignaturesTooltip = ({ signed, required }) => `Waiting for signatures: ${signed} of ${required}.`;
export const AWAITING_EXECUTION_TOOLTIP = "All signatures are in. Waiting for execution.";
/** Takes unix SECONDS. */
export const executeByTooltip = (expiresAt) => `Execute it by ${formatUtcDayTime(expiresAt)}.`;
/** `Can be applied in 9 minutes, from Oct 13, 13:02 UTC. Expires on Oct 20, 13:02 UTC.` Takes unix SECONDS. */
export const inDelayTooltip = (appliesAt, expiresAt, nowMs) => {
	const from = `Can be applied in ${formatTimeUntil(appliesAt, nowMs)}, from ${formatUtcDayTime(appliesAt)}.`;
	return expiresAt === undefined ? from : `${from} Expires on ${formatUtcDayTime(expiresAt)}.`;
};
/** Takes unix SECONDS. */
export const readyToApplyTooltip = (expiresAt) => expiresAt === undefined ? "A signer must apply it. Nothing happens by itself." : `A signer must apply it by ${formatUtcDayTime(expiresAt)}. Nothing happens by itself.`;
export const EXPIRED_TOOLTIP = "It was not applied in time. The current rules stay in force.";
export const SIGNING_EXPIRED_TOOLTIP = "It can no longer be signed. The current rules stay in force.";
export const GUARD_REMOVAL_TOOLTIP = "Waiting for a signer to remove the guard. Until then, this Safe account can't send anything.";
export const PROCESSING_TOOLTIP = "The transaction is executed. It can take a moment to show here.";
export const FAILED_TOOLTIP = "The transaction failed. Nothing changed on this account.";
