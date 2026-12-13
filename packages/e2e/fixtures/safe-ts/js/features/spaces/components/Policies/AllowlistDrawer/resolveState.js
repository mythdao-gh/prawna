import { CONNECT_TO_SIGN_LINE, connectHelper, executeLine, signedAndWaitingLine, signAndExecuteLine } from "../../../../../@safe-global/views/features/spaces/components/Policies/SpendingLimitDrawer/messages.js";
import { APPLIED_ON_EXECUTION_LINE, CHANGE_IN_PROGRESS_HELPER, EDIT_CONNECT_HELPER, LOWER_NONCE_HELPER, NOT_A_SIGNER_EDIT_HELPER, OUTCOME_TITLE, PENDING_BANNER_TITLE, APPLY_CONNECT_HELPER, APPLY_NOT_A_SIGNER_HELPER, APPLY_EXECUTED_LINE, APPLY_SIGNER_HELPER, EXPIRED_HELPER, GUARD_REMOVAL_BANNER_LINE, GUARD_REMOVAL_BANNER_TITLE, GUARD_REMOVAL_PENDING_BANNER_TITLE, GUARD_REMOVED_LINE, REMOVE_GUARD_CONNECT_HELPER, REMOVE_GUARD_NOT_A_SIGNER_HELPER, UNENFORCED_BANNER_LINE, UNENFORCED_BANNER_TITLE, lowerNonceLine, outcomeLine } from "../../../../../@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/messages.js";
import { POLICY_CHANGE_DELAY } from "../../../../../@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants.js";
import { getAllowlistOutcome, getApplyStage } from "../utils/allowlistStatus.js";
/** A wallet that is not a signer gets no reason until it is known whether it is a proposer. */
const reasonOnceKnown = (viewer, reason) => viewer.isProposer === undefined ? undefined : reason;
const resolveActive = (viewer, isChangeInProgress) => {
	if (isChangeInProgress) return {
		kind: "active",
		action: "manage",
		disabled: true,
		helper: CHANGE_IN_PROGRESS_HELPER
	};
	if (!viewer.address) return {
		kind: "active",
		action: "connect",
		disabled: false,
		helper: EDIT_CONNECT_HELPER
	};
	if (!viewer.isSigner && !viewer.isProposer) {
		return {
			kind: "active",
			action: "manage",
			disabled: true,
			helper: reasonOnceKnown(viewer, NOT_A_SIGNER_EDIT_HELPER)
		};
	}
	return {
		kind: "active",
		action: "manage",
		disabled: false
	};
};
const UNENFORCED_STATE = {
	kind: "unenforced",
	action: "none",
	bannerTitle: UNENFORCED_BANNER_TITLE,
	bannerLine2: UNENFORCED_BANNER_LINE
};
const resolveRemoveGuard = (viewer) => {
	const base = {
		kind: "remove-guard",
		bannerTitle: GUARD_REMOVAL_BANNER_TITLE,
		bannerLine2: GUARD_REMOVAL_BANNER_LINE
	};
	if (!viewer.address) return {
		...base,
		action: "connect",
		disabled: false,
		helper: REMOVE_GUARD_CONNECT_HELPER
	};
	if (!viewer.isSigner && !viewer.isProposer) {
		return {
			...base,
			action: "remove-guard",
			disabled: true,
			helper: reasonOnceKnown(viewer, REMOVE_GUARD_NOT_A_SIGNER_HELPER)
		};
	}
	return {
		...base,
		action: "remove-guard",
		disabled: false,
		helper: APPLY_SIGNER_HELPER
	};
};
const resolveReadyToApply = (operation, viewer) => {
	const base = {
		kind: "ready-to-apply",
		operation
	};
	if (!viewer.address) return {
		...base,
		action: "connect",
		disabled: false,
		helper: APPLY_CONNECT_HELPER
	};
	if (!viewer.isSigner && !viewer.isProposer) {
		return {
			...base,
			action: "apply",
			disabled: true,
			helper: reasonOnceKnown(viewer, APPLY_NOT_A_SIGNER_HELPER)
		};
	}
	return {
		...base,
		action: "apply",
		disabled: false,
		helper: APPLY_SIGNER_HELPER
	};
};
const resolveScheduled = (change, viewer, nowMs) => {
	const { operation } = change;
	const stage = getApplyStage(change, nowMs);
	if (stage === "expired") {
		return {
			kind: "expired-request",
			operation,
			action: "discard",
			helper: EXPIRED_HELPER[operation]
		};
	}
	if (stage === "ready") return resolveReadyToApply(operation, viewer);
	return {
		kind: "scheduled",
		operation,
		action: "apply-later",
		disabled: true
	};
};
const resolvePending = (policy, viewer, safeName, isBehindLowerNonce) => {
	const isFullySigned = policy.confirmationsSubmitted >= policy.confirmationsRequired;
	const waitsForLowerNonce = isFullySigned && isBehindLowerNonce === true;
	const nonceUnknown = isFullySigned && typeof isBehindLowerNonce !== "boolean" ? isBehindLowerNonce ?? "loading" : undefined;
	const base = {
		kind: "pending",
		operation: policy.operation,
		bannerTitle: policy.step === "remove-guard" ? GUARD_REMOVAL_PENDING_BANNER_TITLE : PENDING_BANNER_TITLE[policy.operation],
		signed: policy.confirmationsSubmitted,
		required: policy.confirmationsRequired,
		...waitsForLowerNonce ? { waitsForLowerNonce } : {},
		...nonceUnknown ? { nonceUnknown } : {}
	};
	if (!viewer.address) {
		return {
			...base,
			action: "connect",
			bannerLine2: waitsForLowerNonce ? lowerNonceLine(safeName) : CONNECT_TO_SIGN_LINE,
			helper: connectHelper(safeName)
		};
	}
	// Anyone can execute a fully signed Safe transaction, so this outranks the signer checks below.
	if (isFullySigned) {
		if (waitsForLowerNonce) {
			return {
				...base,
				action: "review",
				bannerLine2: lowerNonceLine(safeName),
				helper: LOWER_NONCE_HELPER
			};
		}
		return nonceUnknown ? {
			...base,
			action: "review"
		} : {
			...base,
			action: "review",
			bannerLine2: executeLine(policy.operation)
		};
	}
	if (!viewer.isSigner) return {
		...base,
		action: "copy-link"
	};
	if (viewer.hasSigned === undefined) return {
		...base,
		action: "review"
	};
	if (viewer.hasSigned) {
		const missing = policy.confirmationsRequired - policy.confirmationsSubmitted;
		return {
			...base,
			action: "copy-link",
			bannerLine2: signedAndWaitingLine(missing)
		};
	}
	return {
		...base,
		action: "review",
		bannerLine2: signAndExecuteLine(policy.operation)
	};
};
const executedLine = (policy, changeDelay) => {
	if (policy.appliesOnExecution) return APPLIED_ON_EXECUTION_LINE;
	if (policy.step === "apply") return APPLY_EXECUTED_LINE[policy.operation];
	if (policy.step === "remove-guard") return GUARD_REMOVED_LINE;
	return outcomeLine("executed", policy.operation, changeDelay);
};
const resolveClosed = (policy, outcome, changeDelay) => ({
	kind: "closed",
	operation: policy.operation,
	action: "none",
	bannerTitle: OUTCOME_TITLE[outcome],
	bannerLine2: outcome === "executed" ? executedLine(policy, changeDelay) : outcomeLine(outcome, policy.operation, changeDelay)
});
export const resolveAllowlistDrawerState = (policy, viewer, safeName, outcome = getAllowlistOutcome(policy, Date.now()), nowMs = Date.now(), changeDelay = POLICY_CHANGE_DELAY, isBehindLowerNonce, isChangeInProgress = false) => {
	if (policy.status !== "active") {
		return outcome ? resolveClosed(policy, outcome, changeDelay) : resolvePending(policy, viewer, safeName, isBehindLowerNonce);
	}
	if (policy.awaitingGuardRemoval) return resolveRemoveGuard(viewer);
	if (policy.scheduledChange) return resolveScheduled(policy.scheduledChange, viewer, nowMs);
	return policy.enabled ? resolveActive(viewer, isChangeInProgress) : UNENFORCED_STATE;
};
