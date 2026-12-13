import { useCallback } from "../../../../../stubs/react.js";
import { getSafeTxHashFromTxId } from "../../../../../utils/transactions.js";
import { useSaveAllowlistConfiguration } from "./useSaveAllowlistConfiguration.js";
/** The flow's submit: once its transaction is proposed or executed, CGW stores the configurations it requests. */
export const useSaveRequestsAfterSigning = () => {
	const { save, fail } = useSaveAllowlistConfiguration();
	return useCallback(({ txId, data } = {}) => {
		const requests = data?.configurationRequests ?? [];
		if (requests.length === 0) return;
		const safeTxHash = txId ? getSafeTxHashFromTxId(txId) : undefined;
		if (!safeTxHash) {
			// A role execution is a module transaction, which CGW cannot read the request from
			fail(new Error(`No Safe transaction to store the configuration requests with: ${txId ?? "no txId"}`));
			return;
		}
		for (const { configurations } of requests) void save(configurations, safeTxHash);
	}, [save, fail]);
};
