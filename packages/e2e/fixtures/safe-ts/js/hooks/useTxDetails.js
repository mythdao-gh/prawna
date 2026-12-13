import { useTransactionsGetTransactionByIdV1Query } from "../@safe-global/store/gateway/AUTO_GENERATED/transactions.js";
import useChainId from "./useChainId.js";
function useTxDetails(txId) {
	const chainId = useChainId();
	const { currentData, error, isLoading } = useTransactionsGetTransactionByIdV1Query({
		chainId: chainId || "",
		id: txId || ""
	}, {
		skip: !chainId || !txId,
		refetchOnMountOrArgChange: true
	});
	return [
		currentData,
		error ? new Error(String(error)) : undefined,
		isLoading
	];
}
export default useTxDetails;
