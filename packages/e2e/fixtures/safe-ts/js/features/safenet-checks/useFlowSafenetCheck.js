import { useContext } from "../../stubs/react.js";
import { TxFlowContext } from "../../components/tx-flow/TxFlowProvider.js";
import { getSafeTxHashFromTxId } from "../../utils/transactions.js";
import { isMultisigDetailedExecutionInfo } from "../../utils/transaction-guards.js";
import useSafeInfo from "../../hooks/useSafeInfo.js";
import { useSafenetCheck } from "../../@safe-global/utils/features/safenet-checks/hooks/index.js";
/** The open flow's check; reads once its submission time is known, and all callers share one chain read. */
export const useFlowSafenetCheck = (enabled = true) => {
	const { txId, txDetails } = useContext(TxFlowContext);
	const safeTxHash = txId ? getSafeTxHashFromTxId(txId) : undefined;
	const submittedAt = txDetails && isMultisigDetailedExecutionInfo(txDetails.detailedExecutionInfo) ? txDetails.detailedExecutionInfo.submittedAt : undefined;
	const { safe, safeAddress } = useSafeInfo();
	const check = useSafenetCheck(enabled && submittedAt !== undefined ? safeTxHash : undefined, submittedAt, {
		chainId: safe.chainId,
		safeAddress
	});
	return {
		safeTxHash,
		submittedAt,
		check
	};
};
