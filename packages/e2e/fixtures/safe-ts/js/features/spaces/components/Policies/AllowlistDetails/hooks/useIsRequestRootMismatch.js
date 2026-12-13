import { useMemo } from "../../../../../../stubs/react.js";
import { skipToken } from "../../../../../../stubs/@reduxjs__toolkit__query.js";
import { useTransactionsGetTransactionByIdV1Query } from "../../../../../../@safe-global/store/gateway/AUTO_GENERATED/transactions.js";
import { isRequestedRootMismatch } from "../../../../../policy-guard/public/services/policyGuardEncoders.js";
import { toTransactionCalls } from "../../RecipientAllowlistFlow/utils/transactionCalls.js";
import { getPendingTxId } from "../../utils/mapPendingPolicies.js";
/** Whether the rules CGW serves for a queued request hash to none of the roots its transaction requests. */
export const useIsRequestRootMismatch = (policy, configurations) => {
	const { chainId } = policy.safe;
	const isRequest = policy.step === "request" && !!configurations;
	const { currentData } = useTransactionsGetTransactionByIdV1Query(isRequest ? {
		chainId,
		id: getPendingTxId(policy)
	} : skipToken);
	const txData = currentData?.txData;
	return useMemo(() => {
		if (!isRequest || !configurations || !txData) return false;
		const calls = toTransactionCalls(chainId, {
			to: txData.to.value,
			value: txData.value ?? "0",
			data: txData.hexData ?? "0x",
			operation: txData.operation
		});
		return isRequestedRootMismatch(chainId, calls, [configurations]);
	}, [
		isRequest,
		configurations,
		txData,
		chainId
	]);
};
