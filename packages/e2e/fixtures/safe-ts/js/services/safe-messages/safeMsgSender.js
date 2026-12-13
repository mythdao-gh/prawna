import { cgwApi } from "../../@safe-global/store/gateway/AUTO_GENERATED/messages.js";
import { buildSignatureBytes, EthSafeSignature } from "../../stubs/@safe-global__protocol-kit.js";
import { safeMsgDispatch, SafeMsgEvent } from "./safeMsgEvents.js";
import { generateSafeMessageHash, isEIP712TypedData, tryOffChainMsgSigning } from "../../@safe-global/utils/utils/safe-messages.js";
import { normalizeTypedData } from "../../@safe-global/utils/utils/web3.js";
import { getAssertedChainSigner } from "../tx/tx-sender/sdk.js";
import { asError } from "../../@safe-global/utils/services/exceptions/utils.js";
import { getStoreInstance } from "../../store/index.js";
/**
* Signs the message with the connected signer. A Safe signer's signature only validates through EIP-1271,
* so it is encoded as a contract signature of that Safe.
*/
const signMessage = async (provider, safe, message, safeSignerAddress) => {
	const signer = await getAssertedChainSigner(provider);
	const signature = await tryOffChainMsgSigning(signer, safe, message);
	if (!safeSignerAddress) return signature;
	return buildSignatureBytes([new EthSafeSignature(safeSignerAddress, signature, true)]);
};
export const dispatchSafeMsgProposal = async ({ provider, safe, message, origin = "", safeSignerAddress, declared }) => {
	const messageHash = generateSafeMessageHash(safe, message);
	try {
		const signature = await signMessage(provider, safe, message, safeSignerAddress);
		let normalizedMessage = message;
		if (isEIP712TypedData(message)) {
			normalizedMessage = normalizeTypedData(message);
		}
		const createMessageDto = {
			message: normalizedMessage,
			signature,
			origin: origin || null,
			...declared && { declared }
		};
		// Use RTK Query mutation to propose message
		const store = getStoreInstance();
		const result = await store.dispatch(cgwApi.endpoints.messagesCreateMessageV1.initiate({
			chainId: safe.chainId,
			safeAddress: safe.address.value,
			createMessageDto
		}));
		if ("error" in result) {
			throw asError(result.error);
		}
	} catch (error) {
		safeMsgDispatch(SafeMsgEvent.PROPOSE_FAILED, {
			messageHash,
			error: asError(error)
		});
		throw error;
	}
	safeMsgDispatch(SafeMsgEvent.PROPOSE, { messageHash });
};
export const dispatchSafeMsgConfirmation = async ({ provider, safe, message, safeSignerAddress }) => {
	const messageHash = generateSafeMessageHash(safe, message);
	try {
		const signature = await signMessage(provider, safe, message, safeSignerAddress);
		// Use RTK Query mutation to confirm message
		const store = getStoreInstance();
		const result = await store.dispatch(cgwApi.endpoints.messagesUpdateMessageSignatureV1.initiate({
			chainId: safe.chainId,
			messageHash,
			updateMessageSignatureDto: { signature }
		}));
		if ("error" in result) {
			throw asError(result.error);
		}
	} catch (error) {
		safeMsgDispatch(SafeMsgEvent.CONFIRM_PROPOSE_FAILED, {
			messageHash,
			error: asError(error)
		});
		throw error;
	}
	safeMsgDispatch(SafeMsgEvent.CONFIRM_PROPOSE, { messageHash });
};
