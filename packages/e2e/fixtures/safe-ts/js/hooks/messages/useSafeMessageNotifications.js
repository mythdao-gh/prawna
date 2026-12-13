import { useEffect, useMemo, useRef } from "../../stubs/react.js";
import { SafeMsgEvent, safeMsgSubscribe } from "../../services/safe-messages/safeMsgEvents.js";
import { useAppDispatch, useAppSelector } from "../../store/index.js";
import { selectNotifications, showNotification } from "../../store/notificationsSlice.js";
import { isSafeMessageListItem } from "../../utils/safe-message-guards.js";
import useSafeMessages from "./useSafeMessages.js";
import { selectPendingSafeMessages } from "../../store/pendingSafeMessagesSlice.js";
import useIsSafeOwner from "../useIsSafeOwner.js";
import { AppRoutes } from "../../config/routes.js";
import useWallet from "../wallets/useWallet.js";
import { useCurrentChain } from "../useChains.js";
import useSafeAddress from "../useSafeAddress.js";
import { withSpaceIdInUrl, useUrlSpaceId } from "../useUrlSpaceId.js";
// Signing failures are absent by design: `SignMessage` is the only surface that
// can produce them, and it renders them inline next to its CTA (WA-3502).
const SafeMessageNotifications = {
	[SafeMsgEvent.PROPOSE]: "You successfully signed the message.",
	[SafeMsgEvent.CONFIRM_PROPOSE]: "You successfully confirmed the message.",
	[SafeMsgEvent.SIGNATURE_PREPARED]: "The message was successfully confirmed."
};
export const _getSafeMessagesAwaitingConfirmations = (items, pendingMsgs, walletAddress) => {
	return items.filter(isSafeMessageListItem).filter((message) => {
		const needsConfirmation = message.status === "NEEDS_CONFIRMATION";
		const isPending = !!pendingMsgs[message.messageHash];
		const canSign = message.confirmations.every(({ owner }) => owner.value !== walletAddress);
		return needsConfirmation && !isPending && canSign;
	});
};
const useSafeMessageNotifications = () => {
	const dispatch = useAppDispatch();
	/**
	* Show notifications of a messages's lifecycle
	*/
	useEffect(() => {
		const entries = Object.entries(SafeMessageNotifications);
		const unsubFns = entries.map(([event, message]) => safeMsgSubscribe(event, (detail) => {
			const isSuccess = event === SafeMsgEvent.PROPOSE || event === SafeMsgEvent.SIGNATURE_PREPARED;
			dispatch(showNotification({
				message,
				groupKey: detail.messageHash,
				variant: isSuccess ? "success" : "info"
			}));
		}));
		return () => {
			unsubFns.forEach((unsub) => unsub());
		};
	}, [dispatch]);
	/**
	* If there's at least one message awaiting confirmations, show a notification for it
	*/
	const { page } = useSafeMessages();
	const pendingMsgs = useAppSelector(selectPendingSafeMessages);
	const wallet = useWallet();
	const isOwner = useIsSafeOwner();
	const notifications = useAppSelector(selectNotifications);
	const chain = useCurrentChain();
	const spaceId = useUrlSpaceId();
	const safeAddress = useSafeAddress();
	const notifiedAwaitingMessageHashes = useRef([]);
	const msgsNeedingConfirmation = useMemo(() => {
		if (!page?.results) {
			return [];
		}
		return _getSafeMessagesAwaitingConfirmations(page.results, pendingMsgs, wallet?.address || "");
	}, [
		page?.results,
		pendingMsgs,
		wallet?.address
	]);
	useEffect(() => {
		if (!isOwner || msgsNeedingConfirmation.length === 0) {
			return;
		}
		const messageHash = msgsNeedingConfirmation[0].messageHash;
		const hasNotified = notifiedAwaitingMessageHashes.current.includes(messageHash);
		if (hasNotified) {
			return;
		}
		dispatch(showNotification({
			variant: "info",
			message: "A message requires your confirmation.",
			link: {
				href: withSpaceIdInUrl(`${AppRoutes.transactions.messages}?safe=${chain?.shortName}:${safeAddress}`, spaceId),
				title: "View messages"
			},
			groupKey: messageHash
		}));
		notifiedAwaitingMessageHashes.current.push(messageHash);
	}, [
		dispatch,
		isOwner,
		notifications,
		msgsNeedingConfirmation,
		chain?.shortName,
		safeAddress,
		spaceId
	]);
};
export default useSafeMessageNotifications;
