import { safeMsgDispatch, SafeMsgEvent } from "./safeMsgEvents.js";
const isMessageFullySigned = (message) => {
	return message.confirmationsSubmitted >= message.confirmationsRequired && !!message.preparedSignature;
};
/**
* Dispatches a notification including the `preparedSignature` of the message if it is fully signed.
*
* @param chainId
* @param safeMessageHash
* @param onClose
* @param requestId
*/
export const dispatchPreparedSignature = async (message, safeMessageHash, onClose, requestId) => {
	if (isMessageFullySigned(message)) {
		safeMsgDispatch(SafeMsgEvent.SIGNATURE_PREPARED, {
			messageHash: safeMessageHash,
			requestId,
			signature: message.preparedSignature
		});
		onClose();
	}
};
