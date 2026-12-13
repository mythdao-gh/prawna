import { useMemo } from "../../../stubs/react.js";
import useAsync from "../../../@safe-global/utils/hooks/useAsync.js";
import { useMemoDeepCompare } from "../../../@safe-global/utils/features/safe-shield/hooks/util-hooks/index.js";
import { getSafeInfo } from "../../../stubs/@safe-global__safe-gateway-typescript-sdk.js";
import { useTransactionsGetTransactionByIdV1Query } from "../../../@safe-global/store/gateway/AUTO_GENERATED/transactions.js";
import extractTxInfo from "../../../services/tx/extractTxInfo.js";
import { toDecimalString } from "../../../@safe-global/utils/utils/numbers.js";
import { Safe__factory } from "../../../stubs/@safe-global__utils__types.js";
import { getNestedExecTransactionHashFromInfo } from "../../../@safe-global/utils/utils/safeTransaction.js";
const safeInterface = Safe__factory.createInterface();
/**
* Detects if a transaction is a nested Safe transaction.
* Checks for approveHash or execTransaction calls to another Safe.
*
* @param safeTx - The Safe transaction to analyze
* @returns Information about the nested transaction, or null if not nested
*/
export const detectNestedTransaction = (safeTx) => {
	if (!safeTx?.data.data) return null;
	const txData = safeTx.data.data;
	const approveHashSelector = safeInterface.getFunction("approveHash").selector;
	const execTransactionSelector = safeInterface.getFunction("execTransaction").selector;
	if (txData.startsWith(approveHashSelector)) {
		try {
			const params = safeInterface.decodeFunctionData("approveHash", txData);
			return {
				type: "approveHash",
				signedHash: params[0],
				nestedSafeAddress: safeTx.data.to
			};
		} catch (e) {
			return null;
		}
	}
	if (txData.startsWith(execTransactionSelector)) {
		try {
			const decodedParams = safeInterface.decodeFunctionData("execTransaction", txData);
			if (!decodedParams || decodedParams.length < 9) {
				return null;
			}
			const [to, value, data, operation, safeTxGas, baseGas, gasPrice, gasToken, refundReceiver] = decodedParams;
			return {
				type: "execTransaction",
				nestedSafeAddress: safeTx.data.to,
				txParams: {
					to,
					value: toDecimalString(value),
					data,
					operation: Number(operation),
					safeTxGas: toDecimalString(safeTxGas),
					baseGas: toDecimalString(baseGas),
					gasPrice: toDecimalString(gasPrice),
					gasToken,
					refundReceiver
				}
			};
		} catch (error) {
			return null;
		}
	}
	return null;
};
/**
* Hook to detect and fetch data for nested Safe transactions.
*
* @param safeTx - The Safe transaction to analyze
* @param chain - The current blockchain network information
* @returns An object containing nested Safe info, nested transaction, and a boolean flag
*
* @example
* ```typescript
* const { nestedSafeInfo, nestedSafeTx, isNested } = useNestedTransaction(safeTx, chain)
*
* if (isNested) {
*   // Handle nested transaction simulation
* }
* ```
*/
export const useNestedTransaction = (safeTx, chain) => {
	const nestedTxInfo = useMemoDeepCompare(() => detectNestedTransaction(safeTx), [safeTx?.data.to.toLowerCase(), safeTx?.data.data]);
	const [nestedSafeInfo, , nestedSafeInfoLoading] = useAsync(() => !!chain && !!nestedTxInfo?.nestedSafeAddress ? getSafeInfo(chain.chainId, nestedTxInfo.nestedSafeAddress) : undefined, [chain, nestedTxInfo]);
	const nestedTxHash = useMemo(() => {
		if (!nestedTxInfo) return "";
		if (nestedTxInfo.type === "approveHash") {
			return nestedTxInfo.signedHash;
		}
		return getNestedExecTransactionHashFromInfo({
			safeAddress: nestedTxInfo.nestedSafeAddress,
			safeVersion: nestedSafeInfo?.version ?? undefined,
			chainId: chain?.chainId,
			txParams: nestedTxInfo.txParams,
			nonce: nestedSafeInfo?.nonce
		});
	}, [
		nestedTxInfo,
		nestedSafeInfo,
		chain
	]);
	const { data: nestedTxDetails, isLoading: nestedTxDetailsLoading } = useTransactionsGetTransactionByIdV1Query({
		chainId: chain?.chainId || "",
		id: nestedTxHash
	}, { skip: !nestedTxInfo || !chain?.chainId || !nestedTxHash });
	const nestedSafeTx = useMemo(() => {
		if (!nestedTxInfo || !nestedTxDetails) return undefined;
		return {
			addSignature: () => {},
			encodedSignatures: () => "",
			getSignature: () => undefined,
			data: extractTxInfo(nestedTxDetails).txParams,
			signatures: new Map()
		};
	}, [nestedTxInfo, nestedTxDetails]);
	const isNested = !!nestedTxInfo && !!nestedSafeInfo && !!nestedSafeTx;
	const isNestedLoading = !!nestedTxInfo && !isNested && (nestedSafeInfoLoading || nestedTxDetailsLoading);
	return {
		nestedSafeInfo,
		nestedSafeTx,
		isNested,
		isNestedLoading
	};
};
