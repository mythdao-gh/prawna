import { OperationType } from "../../../stubs/@safe-global__types-kit.js";
/** A built transaction as the one call the guard sees; a batch stays one DELEGATECALL to MultiSend. */
export const toGuardCheckCalls = (safeTx) => {
	if (!safeTx) return undefined;
	const { to, value, data, operation = OperationType.Call, safeTxGas, baseGas, gasPrice, gasToken, refundReceiver } = safeTx.data;
	return [{
		to,
		value,
		data,
		operation,
		safeTxGas,
		baseGas,
		gasPrice,
		gasToken,
		refundReceiver
	}];
};
