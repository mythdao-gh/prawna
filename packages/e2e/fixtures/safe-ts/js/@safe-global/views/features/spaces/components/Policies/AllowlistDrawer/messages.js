import { differenceInDays, formatDistanceStrict } from "../../../../../../../stubs/date-fns.js";
import { IN_UTC, MS_PER_SECOND, formatTimeUntil, formatUtcDate } from "../../../../../../utils/utils/date.js";
import { PENDING_OUTCOME_TITLE } from "../SpendingLimitDrawer/messages.js";
export const PENDING_BANNER_TITLE = {
	create: "The allowlist is not active as the transaction is not yet executed.",
	remove: "This allowlist is still active until the removal is executed.",
	update: "The current recipients still apply until the change is executed."
};
export const GUARD_REMOVAL_PENDING_BANNER_TITLE = "This Safe account can't send anything until the guard is removed.";
export const lowerNonceLine = (safeName) => `First execute the transactions with a lower nonce in the queue of ${safeName}.`;
export const LOWER_NONCE_HELPER = "Transactions with a lower nonce must be executed first.";
export const QUEUE_LINK_LABEL = "Open queue";
export const EDIT_CONNECT_HELPER = "Connect a signer or proposer wallet to edit.";
export const NOT_A_SIGNER_EDIT_HELPER = "Only signers and proposers of this Safe account can edit this allowlist.";
/** On the rules in force, while the row of a change to them stands beside them in the table. */
export const CHANGE_IN_PROGRESS_HELPER = "A change to this allowlist is in progress. Wait until it's done to make another.";
// Every change to the allowlist waits out the guard's delay after execution.
const EXECUTED_LINE = {
	create: (changeDelay) => `After ${changeDelay}, a second transaction needs to be executed to activate the allowlist.`,
	update: (changeDelay) => `After ${changeDelay}, a second transaction needs to be executed to apply the new rules.`,
	remove: (changeDelay) => `After ${changeDelay}, a second transaction needs to be executed to remove the allowlist.`
};
export const APPLIED_ON_EXECUTION_LINE = "The allowlist is active now. It can take a moment to show here.";
export const APPLY_EXECUTED_LINE = {
	create: APPLIED_ON_EXECUTION_LINE,
	update: "The new rules apply now. It can take a moment to show here.",
	remove: "The rules are removed. Remove the guard to finish. It can take a moment to show here."
};
export const GUARD_REMOVED_LINE = "The guard is removed. It can take a moment to show here.";
export const OUTCOME_TITLE = {
	...PENDING_OUTCOME_TITLE,
	expired: "Transaction expired"
};
const EXPIRED_LINE = "It can no longer be signed. Set up the allowlist again to retry.";
export const outcomeLine = (outcome, operation, changeDelay) => {
	if (outcome === "executed") return EXECUTED_LINE[operation](changeDelay);
	return outcome === "expired" ? EXPIRED_LINE : "Close this panel to see the current policies.";
};
export const ACTIVATED_BANNER_TITLE = "Your allowlist is now active";
export const activatedBannerLine = (safeName, recipientCount, changeDelay) => `${safeName} can only send the allowed tokens to the ${recipientCount} allowed ${recipientCount === 1 ? "recipient" : "recipients"}. Further changes will take ${changeDelay} to apply.`;
export const UNENFORCED_BANNER_TITLE = "Safe policy guard removed";
export const UNENFORCED_BANNER_LINE = "Allowlist not applied as the guard is removed.";
export const NOT_COVERED_BADGE = "Not covered";
export const NOT_COVERED_LINE = "They can still send any token to any address. Edit the allowlist to include them.";
export const APPLY_SECTION_TITLE = {
	waiting: "Waiting period",
	ready: "Apply window",
	expired: "Request"
};
export const APPLY_READY_LABEL = {
	waiting: "Can be applied from",
	ready: "Ready since",
	expired: "Ready since"
};
export const APPLY_END_LABEL = {
	waiting: "Apply by",
	ready: "Apply by",
	expired: "Expired"
};
export const REQUESTED_LABEL = "Requested";
export const SAFE_ACCOUNT_LABEL = "Safe account";
// A first allowlist reads as one thing ("it"); an edit reads as the changes ("they"), as in the design.
const WAITING_TITLE = {
	create: (timeLeft) => `Your allowlist can be applied in ${timeLeft}`,
	update: (timeLeft) => `Your changes can be applied in ${timeLeft}`,
	remove: (timeLeft) => `Your allowlist can be removed in ${timeLeft}`
};
const READY_TITLE = {
	create: "Your allowlist is ready to apply",
	update: "Your changes are ready to apply",
	remove: "Your allowlist is ready to remove"
};
const EXPIRED_TITLE = {
	create: "Your allowlist expired",
	update: "Your changes expired",
	remove: "Your removal expired"
};
export const applyBannerTitle = (stage, operation, timeLeft) => {
	switch (stage) {
		case "waiting": return WAITING_TITLE[operation](timeLeft);
		case "ready": return READY_TITLE[operation];
		case "expired": return EXPIRED_TITLE[operation];
	}
};
const WAITING_LINE = {
	create: (readyAt) => `From ${readyAt}, a second transaction will need to be executed to apply it. Until then, transactions aren't checked against it.`,
	update: (readyAt) => `From ${readyAt}, a second transaction will need to be executed to apply them. Until then, the current rules apply.`,
	remove: (readyAt) => `From ${readyAt}, a second transaction will need to be executed to remove it. Until then, the allowlist stays active.`
};
const READY_LINE_START = {
	create: "It takes effect once a second transaction is executed.",
	update: "They take effect once a second transaction is executed.",
	remove: "Its rules are deleted once a second transaction is executed, and the guard can then be removed."
};
const EXPIRED_LINE_BY = {
	create: (by) => `It wasn't applied ${by}, so it can't take effect anymore. Transactions aren't checked against an allowlist.`,
	update: (by) => `They weren't applied ${by}, so they can't take effect anymore. The current rules stay in place.`,
	remove: (by) => `It wasn't applied ${by}, so the allowlist stays active.`
};
export const applyBannerLine = (stage, operation, { readyAt, endAt, signatures }) => {
	switch (stage) {
		case "waiting": return WAITING_LINE[operation](readyAt);
		case "ready": {
			const needs = signatures ? `It needs ${signatures.threshold} of ${signatures.owners} signatures` : "It needs the Safe account's signatures";
			const deadline = endAt ? ` and must be executed by ${endAt}` : "";
			return `${READY_LINE_START[operation]} ${needs}${deadline}.`;
		}
		case "expired": return EXPIRED_LINE_BY[operation](endAt ? `by ${endAt}` : "in time");
	}
};
export const APPLY_SIGNER_HELPER = "Any signer or proposer can start this transaction.";
export const APPLY_CONNECT_HELPER = "Connect a signer or proposer wallet to apply the allowlist.";
export const APPLY_NOT_A_SIGNER_HELPER = "Only signers and proposers of this Safe account can apply this allowlist.";
export const DISCARD_LABEL = "Discard";
export const DISCARD_ERROR = "Couldn't discard the request. Try again.";
export const EXPIRED_HELPER = {
	create: "To use an allowlist, set it up again.",
	update: "To make these changes, edit the allowlist again.",
	remove: "To remove the allowlist, remove it again."
};
export const GUARD_REMOVAL_BANNER_TITLE = "Your allowlist is removed";
export const GUARD_REMOVAL_BANNER_LINE = "Remove the guard to finish. Until then, this Safe account can't send anything.";
export const REMOVE_GUARD_LABEL = "Remove guard";
export const REMOVE_GUARD_CONNECT_HELPER = "Connect a signer or proposer wallet to remove the guard.";
export const REMOVE_GUARD_NOT_A_SIGNER_HELPER = "Only signers and proposers of this Safe account can remove the guard.";
export const MANAGE_LOCKED_HELPER = "Upgrade to Business to edit or remove the recipient allowlist.";
export const APPLY_LOCKED_HELPER = "Upgrade to Business to apply this change.";
export const REMOVE_GUARD_LOCKED_HELPER = "Upgrade to Business to remove the guard.";
const isLastDay = (until, nowMs) => differenceInDays(until * MS_PER_SECOND, nowMs, IN_UTC) < 1;
const daysLeft = (until, nowMs) => formatDistanceStrict(until * MS_PER_SECOND, nowMs, {
	...IN_UTC,
	unit: "day",
	roundingMethod: "floor"
});
/** `6 days left · until Oct 21, 2026`. Takes unix SECONDS; an expiry in the past is a closed state, not shown. */
export const timeToSignLine = (expiresAt, nowMs) => `${isLastDay(expiresAt, nowMs) ? "Less than a day left" : `${daysLeft(expiresAt, nowMs)} left`} · until ${formatUtcDate(expiresAt)}`;
/** `Apply in 23 hours 59 minutes`, for the button that stays disabled until the guard's delay is over. Takes unix SECONDS. */
export const applyInLabel = (appliesAt, nowMs) => `Apply in ${formatTimeUntil(appliesAt, nowMs)}`;
/** `23 hours 59 minutes left` within the last day, else `6 days left`. Takes unix SECONDS. */
export const timeLeftLabel = (until, nowMs) => `${isLastDay(until, nowMs) ? formatTimeUntil(until, nowMs) : daysLeft(until, nowMs)} left`;
/** Under the disabled review button, while it is unknown whether a lower nonce goes first. */
export const NONCE_CHECK_NOTE = {
	loading: "Checking the Safe's queue…",
	failed: "Couldn't check the Safe's queue. Reload to try again."
};
/** Above the islands of the panel, one per token with its recipients. */
export const TOKENS_AND_RECIPIENTS_TITLE = "Tokens and recipients";
