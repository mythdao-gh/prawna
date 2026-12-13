import { OperationType } from "../../stubs/@safe-global__types-kit.js";
export const migrateBatchTxs = (batchSliceState) => {
	// Iterate over all batches and migrate txDetails to txData
	Object.keys(batchSliceState).forEach((chainId) => {
		if (!batchSliceState[chainId]) return;
		Object.keys(batchSliceState[chainId]).forEach((safeAddress) => {
			batchSliceState[chainId][safeAddress].forEach((batch) => {
				if (batch.txDetails && batch.txDetails.txData && !batch.txData) {
					batch.txData = {
						to: batch.txDetails.txData.to.value,
						value: batch.txDetails.txData.value ?? "0",
						data: batch.txDetails.txData.hexData ?? "0x",
						operation: OperationType.Call
					};
					delete batch.txDetails;
				}
			});
		});
	});
	return batchSliceState;
};
