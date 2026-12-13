import { isSafeMessageListItem } from "../../utils/safe-message-guards.js";
import { useState, useEffect } from "../../stubs/react.js";
import useSafeMessages from "./useSafeMessages.js";
import useAsync from "../../@safe-global/utils/hooks/useAsync.js";
import useSafeInfo from "../useSafeInfo.js";
import { fetchSafeMessage } from "./useSyncSafeMessageSigner.js";
const useSafeMessage = (safeMessageHash) => {
	const [safeMessage, setSafeMessage] = useState();
	const { safe } = useSafeInfo();
	const messages = useSafeMessages();
	const ongoingMessage = messages.page?.results?.filter(isSafeMessageListItem).find((msg) => msg.messageHash === safeMessageHash);
	const [updatedMessage, messageError] = useAsync(async () => {
		if (!safeMessageHash || !safe.chainId) return;
		return fetchSafeMessage(safeMessageHash, safe.chainId);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [
		safeMessageHash,
		safe.chainId,
		safe.messagesTag
	]);
	useEffect(() => {
		setSafeMessage(updatedMessage ?? ongoingMessage);
	}, [ongoingMessage, updatedMessage]);
	return [
		safeMessage,
		setSafeMessage,
		messageError
	];
};
export default useSafeMessage;
