import { useEffect, useMemo, useState } from "../../../../../../stubs/react.js";
import { useTransactionsGetTransactionByIdV1Query } from "../../../../../../@safe-global/store/gateway/AUTO_GENERATED/transactions.js";
import { POLLING_INTERVAL } from "../../../../../../config/constants.js";
import { TxEvent } from "../../../../../../services/tx/txEvents.js";
import { isMultisigDetailedExecutionInfo } from "../../../../../../utils/transaction-guards.js";
import { makeTxFromDetails } from "../../../../../../utils/transactions.js";
import { useRefetchOnTxEvents } from "../../hooks/useRefetchOnTxEvents.js";
import { getPendingTxId } from "../../utils/mapPendingPolicies.js";
import { PENDING_TX_OUTCOME_BY_STATUS } from "../../utils/pendingTxOutcome.js";
const REFETCH_EVENTS = [
	TxEvent.SIGNATURE_PROPOSED,
	TxEvent.ONCHAIN_SIGNATURE_SUCCESS,
	TxEvent.PROCESSED,
	TxEvent.SUCCESS,
	TxEvent.DELETED
];
export const usePendingPolicyTransaction = (policy, isUnlisted = false) => {
	// A transaction that has left the queue can no longer change.
	const [isSettled, setIsSettled] = useState(false);
	const { currentData, error, refetch } = useTransactionsGetTransactionByIdV1Query(
		{
			chainId: policy.safe.chainId,
			id: getPendingTxId(policy)
		},
		// Another signer executing, deleting or replacing it sends no event to this tab.
		{
			refetchOnFocus: !isSettled,
			pollingInterval: isSettled ? 0 : POLLING_INTERVAL,
			skipPollingIfUnfocused: true
		}
	);
	useRefetchOnTxEvents(REFETCH_EVENTS, refetch, !isSettled);
	useEffect(() => {
		if (isUnlisted) refetch();
	}, [isUnlisted, refetch]);
	const transaction = useMemo(() => {
		// A 404 while the row is still listed may be CGW lagging, so only the list leaving confirms a deletion.
		if (isUnlisted && error && "status" in error && error.status === 404) return {
			confirmedBy: [],
			outcome: "deleted"
		};
		if (!currentData) return error ? {
			confirmedBy: [],
			onRetry: refetch
		} : { confirmedBy: [] };
		const execution = isMultisigDetailedExecutionInfo(currentData.detailedExecutionInfo) ? currentData.detailedExecutionInfo : undefined;
		return {
			txSummary: makeTxFromDetails(currentData).transaction,
			confirmedBy: execution?.confirmations.map(({ signer }) => signer.value) ?? [],
			confirmationsSubmitted: execution?.confirmations.length,
			outcome: PENDING_TX_OUTCOME_BY_STATUS[currentData.txStatus]
		};
	}, [
		currentData,
		error,
		isUnlisted,
		refetch
	]);
	useEffect(() => {
		setIsSettled(Boolean(transaction.outcome));
	}, [transaction.outcome]);
	return transaction;
};
