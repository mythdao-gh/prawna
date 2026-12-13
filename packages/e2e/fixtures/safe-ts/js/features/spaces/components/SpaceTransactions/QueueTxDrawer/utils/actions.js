import { isAwaitingExecution } from "../../../../../../utils/transaction-guards.js";
import { getBlockedBy, getBlockedByHint, getNonce, getSignHint } from "../../utils.js";
export const EXPIRED_HINT = "This order expired. Reject or delete it to free the nonce.";
export const BLOCKED_HINT = "It can execute once the earlier nonces have.";
export const getDrawerAction = (args) => {
	const { tx, status, nextNonce } = args;
	const nonce = getNonce(tx);
	if (args.pending) return { kind: "pending" };
	if (args.expired) return {
		kind: "expired",
		hint: EXPIRED_HINT
	};
	if (args.nonceTaken && nonce !== undefined) return {
		kind: "nonceTaken",
		nonce
	};
	const blockedBy = getBlockedBy(status, nonce, nextNonce);
	if (blockedBy !== undefined) {
		return {
			kind: "goTo",
			nonce: blockedBy,
			hint: getBlockedByHint(blockedBy, args.nextStatus)
		};
	}
	if (status === "blocked") return {
		kind: "blocked",
		hint: BLOCKED_HINT
	};
	if (isAwaitingExecution(tx.txStatus)) return { kind: "execute" };
	return {
		kind: "sign",
		hint: getSignHint({
			tx,
			status,
			nextNonce,
			signedOther: args.signedOther
		})
	};
};
/** The footer's hint: what the action can't say itself */
export const getActionHint = (action) => action.kind === "expired" || action.kind === "goTo" || action.kind === "blocked" ? action.hint : undefined;
