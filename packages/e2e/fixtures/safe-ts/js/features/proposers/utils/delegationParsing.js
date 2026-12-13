import { sameAddress } from "../../../@safe-global/utils/utils/addresses.js";
import { isAddress } from "../../../stubs/ethers.js";
import { isTotpValid } from "./totp.js";
import { isQueueServiceDelegateMessage } from "../../../@safe-global/utils/services/delegates/index.js";
/**
* Parses the origin JSON string from a message and validates it's a delegation origin.
*/
export function parseDelegationOrigin(originStr) {
	if (!originStr) return null;
	try {
		const parsed = JSON.parse(originStr);
		if (parsed?.type === "proposer-delegation" && (parsed.action === "add" || parsed.action === "remove") && typeof parsed.delegate === "string" && isAddress(parsed.delegate) && typeof parsed.nestedSafe === "string" && isAddress(parsed.nestedSafe)) {
			return parsed;
		}
	} catch {}
	return null;
}
const DELEGATION_ACTIONS = new Map([["add", "add"], ["delete", "remove"]]);
/**
* Reads the delegation a parent Safe message carries. The queue service drops custom origins, so its signed
* typed data is the source; the origin only identifies messages stored by the transaction service.
*/
export function parseDelegation({ message, origin }) {
	if (typeof message === "string" || !isQueueServiceDelegateMessage(message)) {
		return parseDelegationOrigin(origin);
	}
	const action = DELEGATION_ACTIONS.get(message.message.action);
	const delegate = message.message.delegateAddress;
	const nestedSafe = message.domain.safe;
	if (!action || !isAddress(delegate) || !isAddress(nestedSafe)) return null;
	return {
		type: "proposer-delegation",
		action,
		delegate,
		nestedSafe
	};
}
/**
* Derives the delegation status based on confirmations and TOTP validity.
*/
export function deriveDelegationStatus(confirmationsSubmitted, confirmationsRequired, messageTotp) {
	if (!isTotpValid(messageTotp)) return "expired";
	if (confirmationsSubmitted >= confirmationsRequired) return "ready";
	return "pending";
}
/**
* Extracts the TOTP value from a typed data message.
* Returns undefined if the TOTP cannot be extracted or is invalid.
*/
export function extractTotpFromMessage(message) {
	const typedDataMessage = typeof message === "object" ? message : null;
	const rawTotp = typedDataMessage?.message?.totp;
	if (rawTotp === undefined) return undefined;
	const totp = Number(rawTotp);
	return isNaN(totp) ? undefined : totp;
}
/**
* Parses a message item into a delegation object if it's a valid delegation for the given Safe.
*/
export function parseMessageToDelegation(message, safeAddress, parentSafeAddress) {
	const delegation = parseDelegation(message);
	if (!delegation || !sameAddress(delegation.nestedSafe, safeAddress)) {
		return null;
	}
	const messageTotp = extractTotpFromMessage(message.message);
	if (messageTotp === undefined) return null;
	const status = deriveDelegationStatus(message.confirmationsSubmitted, message.confirmationsRequired, messageTotp);
	if (status === "expired") return null;
	return {
		messageHash: message.messageHash,
		action: delegation.action,
		delegateAddress: delegation.delegate,
		nestedSafeAddress: delegation.nestedSafe,
		parentSafeAddress,
		totp: messageTotp,
		status,
		confirmationsSubmitted: message.confirmationsSubmitted,
		confirmationsRequired: message.confirmationsRequired,
		confirmations: message.confirmations,
		preparedSignature: message.preparedSignature ?? null,
		creationTimestamp: message.creationTimestamp,
		proposedBy: message.proposedBy,
		_timestamp: message.creationTimestamp
	};
}
