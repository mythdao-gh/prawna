import { decodeMultiSendData } from "../../../../../../stubs/@safe-global__protocol-kit.js";
import { OperationType } from "../../../../../../stubs/@safe-global__types-kit.js";
import { isOfficialMultiSendCallOnly } from "../../../../../policy-guard/public/services/officialMultiSend.js";
import { isMultiSendCalldata } from "../../../../../../utils/transaction-calldata.js";
/** The calls of a batch, which is a delegate call to an official MultiSendCallOnly; any other transaction is one call. */
export const toTransactionCalls = (chainId, call) => {
	const isBatch = call.operation === OperationType.DelegateCall && isOfficialMultiSendCallOnly(chainId, call.to) && isMultiSendCalldata(call.data);
	if (!isBatch) return [call];
	try {
		return decodeMultiSendData(call.data);
	} catch {
		return [call];
	}
};
