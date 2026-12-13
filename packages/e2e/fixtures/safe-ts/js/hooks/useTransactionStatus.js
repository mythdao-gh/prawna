import { TransactionStatus } from "../@safe-global/store/gateway/types.js";
import { ReplaceTxHoverContext } from "../components/transactions/GroupedTxListItems/ReplaceTxHoverProvider.js";
import { useAppSelector } from "../store/index.js";
import { PendingStatus, selectPendingTxById } from "../store/pendingTxsSlice.js";
import { isCancelledSwapOrder, isSignableBy } from "../utils/transaction-guards.js";
import { useContext } from "../stubs/react.js";
import useWallet from "./wallets/useWallet.js";
const ReplacedStatus = "WILL_BE_REPLACED";
const AwaitingParentStatus = "AWAITING_PARENT_SIGNATURE";
export const STATUS_LABELS = {
	[TransactionStatus.AWAITING_CONFIRMATIONS]: "Awaiting confirmations",
	[TransactionStatus.AWAITING_EXECUTION]: "Awaiting execution",
	[TransactionStatus.CANCELLED]: "Cancelled",
	[TransactionStatus.FAILED]: "Failed",
	[TransactionStatus.SUCCESS]: "Success",
	[PendingStatus.SUBMITTING]: "Submitting",
	[PendingStatus.PROCESSING]: "Processing",
	[PendingStatus.RELAYING]: "Relaying",
	[PendingStatus.INDEXING]: "Indexing",
	[PendingStatus.SIGNING]: "Signing",
	[PendingStatus.NESTED_SIGNING]: "Signing",
	[ReplacedStatus]: "Transaction will be replaced",
	[AwaitingParentStatus]: "Awaiting parent signature"
};
const WALLET_STATUS_LABELS = {
	...STATUS_LABELS,
	[TransactionStatus.AWAITING_CONFIRMATIONS]: "Needs your confirmation"
};
const useTransactionStatus = (txSummary) => {
	const { txStatus, id } = txSummary;
	const { replacedTxIds } = useContext(ReplaceTxHoverContext);
	const wallet = useWallet();
	const pendingTx = useAppSelector((state) => selectPendingTxById(state, id));
	if (isCancelledSwapOrder(txSummary.txInfo)) {
		return STATUS_LABELS["CANCELLED"];
	}
	if (replacedTxIds.includes(id)) {
		return STATUS_LABELS[ReplacedStatus];
	}
	const statuses = wallet?.address && isSignableBy(txSummary, wallet.address) ? WALLET_STATUS_LABELS : STATUS_LABELS;
	// The child tx is only queued in the parent Safe; nothing happens until the parent's owners execute
	if (pendingTx?.status === PendingStatus.NESTED_SIGNING && !pendingTx.executed) {
		return statuses[AwaitingParentStatus];
	}
	return statuses[pendingTx?.status || txStatus] || "";
};
export default useTransactionStatus;
