import { useMemo } from "../../../stubs/react.js";
import { useTransactionsGetMultipleTransactionDetailsQuery } from "../../../@safe-global/store/gateway/transactions.js";
import { isPaidFromSafe } from "../../../@safe-global/utils/utils/isPaidFromSafe.js";
import useChainId from "../../../hooks/useChainId.js";
import { isMultisigDetailedExecutionInfo } from "../../../utils/transaction-guards.js";
const paysGasFromSafe = ({ detailedExecutionInfo }) => isMultisigDetailedExecutionInfo(detailedExecutionInfo) && isPaidFromSafe({
	gasPrice: detailedExecutionInfo.gasPrice,
	baseGas: detailedExecutionInfo.baseGas,
	refundReceiver: detailedExecutionInfo.refundReceiver?.value
});
const toStatus = (details, isError) => {
	if (isError) return "error";
	return details ? "ready" : "loading";
};
/** Loads the details of a batch, which tell whether its transactions pay gas from the Safe. */
const useBatchTxDetails = (txs, { skip }) => {
	const chainId = useChainId();
	const { currentData, isError, refetch } = useTransactionsGetMultipleTransactionDetailsQuery({
		chainId,
		txIds: txs.map((tx) => tx.transaction.id)
	}, { skip: skip || !chainId });
	const safePaidCount = useMemo(() => currentData?.filter(paysGasFromSafe).length ?? 0, [currentData]);
	return {
		status: toStatus(currentData, isError),
		safePaidCount,
		retry: refetch
	};
};
export default useBatchTxDetails;
