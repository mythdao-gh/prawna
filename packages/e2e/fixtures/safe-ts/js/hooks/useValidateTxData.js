import { SafeTxContext } from "../@safe-global/views/components/tx-flow/SafeTxContext.js";
import { useSafeSDK } from "./coreSDK/safeCoreSDK.js";
import useAsync from "../@safe-global/utils/hooks/useAsync.js";
import { validateTxSignatures } from "../services/tx/executionPreChecks.js";
import { useContext } from "../stubs/react.js";
export const useValidateTxData = (txId) => {
	const { safeTx } = useContext(SafeTxContext);
	const sdk = useSafeSDK();
	return useAsync(async () => {
		if (!sdk || !safeTx) {
			return;
		}
		// Validate hash
		const computedSafeTxHash = await sdk.getTransactionHash(safeTx);
		if (txId && txId.slice(-66) !== computedSafeTxHash) {
			return "The transaction data does not match its safeTxHash";
		}
		// Validate non-1271 signatures locally (shared with the GS026 pre-checks)
		return validateTxSignatures(safeTx, computedSafeTxHash);
	}, [
		sdk,
		safeTx,
		txId
	]);
};
