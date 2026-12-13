import useIsSafeMessagePending from "./useIsSafeMessagePending.js";
import useWallet from "../wallets/useWallet.js";
const ConfirmingStatus = "CONFIRMING";
const AwaitingConfirmationsStatus = "AWAITING_CONFIRMATIONS";
const ConfirmedStatus = "CONFIRMED";
const NeedsConfirmationStatus = "NEEDS_CONFIRMATION";
const STATUS_LABELS = {
	[ConfirmingStatus]: "Confirming",
	[AwaitingConfirmationsStatus]: "Awaiting confirmations",
	[ConfirmedStatus]: "Confirmed",
	[NeedsConfirmationStatus]: "Needs confirmation"
};
const useSafeMessageStatus = (msg) => {
	const isPending = useIsSafeMessagePending(msg.messageHash);
	const wallet = useWallet();
	if (isPending) {
		return STATUS_LABELS[ConfirmingStatus];
	}
	const hasWalletSigned = wallet && msg.confirmations.some(({ owner }) => owner.value === wallet.address);
	const isConfirmed = msg.status === ConfirmedStatus;
	if (hasWalletSigned && !isConfirmed) {
		return STATUS_LABELS[AwaitingConfirmationsStatus];
	}
	return STATUS_LABELS[msg.status];
};
export default useSafeMessageStatus;
