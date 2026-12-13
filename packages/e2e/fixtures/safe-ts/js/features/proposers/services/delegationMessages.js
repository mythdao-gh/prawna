import { cgwApi } from "../../../@safe-global/store/gateway/AUTO_GENERATED/messages.js";
import { sameAddress } from "../../../@safe-global/utils/utils/addresses.js";
import { parseDelegation, parseDelegationOrigin } from "../utils/delegationParsing.js";
import { PendingDelegationConflictError } from "../public/utils/proposerErrors.js";
import { normalizeDelegateTypedData } from "../../../@safe-global/utils/services/delegates/index.js";
import { buildDeclared } from "../../../@safe-global/utils/utils/declaredAttribution.js";
/**
* Builds the origin metadata JSON string for a delegation off-chain message.
*/
export function buildDelegationOrigin(action, delegate, nestedSafe) {
	const origin = {
		type: "proposer-delegation",
		action,
		delegate,
		nestedSafe
	};
	return JSON.stringify(origin);
}
/**
* Creates a new off-chain delegation message on the parent Safe.
* This initiates the multi-sig signature collection process.
*
* If a message already exists for the same delegate/totp:
* - If the action matches, confirms the existing message instead
* - If the action differs, throws an error (can't have add + remove in same TOTP window)
*/
export async function createDelegationMessage(dispatch, chainId, parentSafeAddress, delegateTypedData, signature, origin) {
	const typedDataDelegate = delegateTypedData.message.delegateAddress;
	const parsedOrigin = parseDelegationOrigin(origin);
	if (typedDataDelegate && parsedOrigin && !sameAddress(typedDataDelegate, parsedOrigin.delegate)) {
		throw new Error("Security error: Origin delegate does not match typed data");
	}
	const normalizedMessage = normalizeDelegateTypedData(delegateTypedData);
	const requestedAction = parsedOrigin?.action ?? null;
	const createMessageDto = {
		message: normalizedMessage,
		signature,
		safeAppId: null,
		origin,
		declared: buildDeclared("NATIVE_TRANSFER")
	};
	try {
		await dispatch(cgwApi.endpoints.messagesCreateMessageV1.initiate({
			chainId,
			safeAddress: parentSafeAddress,
			createMessageDto
		})).unwrap();
	} catch (error) {
		// Check if message already exists (400 error)
		const err = error;
		if (err.status === 400 && err.data?.message?.includes("already exists")) {
			// Fetch existing messages to find the conflicting one
			const messagesResult = await dispatch(cgwApi.endpoints.messagesGetMessagesBySafeV1.initiate({
				chainId,
				safeAddress: parentSafeAddress
			})).unwrap();
			// Find the existing message for this delegate
			const existingMessage = messagesResult.results?.find((msg) => {
				if (msg.type !== "MESSAGE") return false;
				const msgDelegation = parseDelegation(msg);
				const msgDelegate = msg.message?.message?.delegateAddress;
				return sameAddress(msgDelegate, typedDataDelegate) && msgDelegation !== null;
			});
			if (existingMessage && existingMessage.type === "MESSAGE") {
				const existingAction = parseDelegation(existingMessage)?.action;
				if (existingAction === requestedAction) {
					// Same action - confirm the existing message instead
					await confirmDelegationMessage(dispatch, chainId, existingMessage.messageHash, signature);
					return;
				} else {
					// Different action - can't have add + remove in same TOTP window
					throw new PendingDelegationConflictError(`A pending "${existingAction}" delegation already exists for this proposer. ` + `Please wait for it to expire (~1 hour) before initiating a "${requestedAction}" action.`);
				}
			} else {
				// Message conflict reported but existing message not found - rethrow original error
				throw error;
			}
		}
		// Re-throw other errors
		throw error;
	}
}
/**
* Adds a co-owner's signature to an existing delegation message.
*/
export async function confirmDelegationMessage(dispatch, chainId, messageHash, signature) {
	await dispatch(cgwApi.endpoints.messagesUpdateMessageSignatureV1.initiate({
		chainId,
		messageHash,
		updateMessageSignatureDto: { signature }
	})).unwrap();
}
