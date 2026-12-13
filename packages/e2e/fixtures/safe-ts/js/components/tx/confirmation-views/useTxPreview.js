import { useTransactionsPreviewTransactionV1Mutation } from "../../../@safe-global/store/gateway/AUTO_GENERATED/transactions.js";
import { Operation } from "../../../@safe-global/store/gateway/types.js";
import useSafeInfo from "../../../hooks/useSafeInfo.js";
import { useEffect } from "../../../stubs/react.js";
const useTxPreview = (safeTxData, customSafeAddress, txId) => {
	const skip = !!txId || !safeTxData;
	const { safe: { chainId }, safeAddress } = useSafeInfo();
	const address = customSafeAddress ?? safeAddress;
	const { operation = Operation.CALL, data = "", to, value } = safeTxData ?? {};
	const [triggerPreview, { data: txPreview, error, isLoading }] = useTransactionsPreviewTransactionV1Mutation();
	useEffect(() => {
		if (skip) return;
		triggerPreview({
			chainId,
			safeAddress: address,
			previewTransactionDto: {
				to: to || "",
				data: data || null,
				value: value || "0",
				operation
			}
		});
	}, [
		skip,
		chainId,
		address,
		operation,
		data,
		to,
		value,
		triggerPreview
	]);
	return [
		txPreview,
		error,
		isLoading
	];
};
export default useTxPreview;
