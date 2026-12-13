import { OperationType } from "../../../../../../stubs/@safe-global__types-kit.js";
import { getMultiSendCallOnlyContractDeployment } from "../../../contracts/deployments.js";
import { SecuritySeverity } from "../types.js";
export class DelegateCallModule {
	isUnexpectedDelegateCall(request) {
		const { chain, safeTransaction, safeVersion } = request;
		if (safeTransaction.data.operation !== OperationType.DelegateCall) {
			return false;
		}
		// We need not check for nested delegate calls as we only use MultiSendCallOnly in the UI
		const multiSendDeployment = getMultiSendCallOnlyContractDeployment(chain, safeVersion);
		return multiSendDeployment?.networkAddresses[chain.chainId] !== safeTransaction.data.to;
	}
	async scanTransaction(request) {
		if (!this.isUnexpectedDelegateCall(request)) {
			return { severity: SecuritySeverity.NONE };
		}
		return {
			severity: SecuritySeverity.HIGH,
			payload: { description: {
				short: "Unexpected DelegateCall",
				long: "This transaction is a DelegateCall. It calls a smart contract that will be able to modify your Safe account."
			} }
		};
	}
}
