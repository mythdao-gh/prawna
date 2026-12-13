import { sameAddress } from "../../../@safe-global/utils/utils/addresses.js";
import { isSwapOwnerCalldata, isAddOwnerWithThresholdCalldata, isRemoveOwnerCalldata, isChangeThresholdCalldata, isMultiSendCalldata } from "../../../utils/transaction-calldata.js";
import { getSafeSingletonDeployment } from "../../../stubs/@safe-global__safe-deployments.js";
import { Interface } from "../../../stubs/ethers.js";
import { decodeMultiSendData } from "../../../stubs/@safe-global__protocol-kit.js";
import { Errors, logError } from "../../../services/exceptions/index.js";
function decodeOwnerManagementTransaction(safe, transaction) {
	const safeDeployment = getSafeSingletonDeployment({ version: safe.version ?? undefined });
	if (!safeDeployment) {
		throw new Error("No Safe deployment found");
	}
	const safeInterface = new Interface(safeDeployment.abi);
	let _owners = safe.owners;
	let _threshold = safe.threshold;
	if (isSwapOwnerCalldata(transaction.data)) {
		const [, ownerToRemove, ownerToAdd] = safeInterface.decodeFunctionData("swapOwner", transaction.data);
		_owners = safe.owners.map((owner) => sameAddress(owner.value, ownerToRemove) ? { value: ownerToAdd } : owner);
	} else if (isAddOwnerWithThresholdCalldata(transaction.data)) {
		const [ownerToAdd, newThreshold] = safeInterface.decodeFunctionData("addOwnerWithThreshold", transaction.data);
		_owners = _owners.concat({ value: ownerToAdd });
		_threshold = Number(newThreshold);
	} else if (isRemoveOwnerCalldata(transaction.data)) {
		const [, ownerToRemove, newThreshold] = safeInterface.decodeFunctionData("removeOwner", transaction.data);
		_owners = safe.owners.filter((owner) => !sameAddress(owner.value, ownerToRemove));
		_threshold = Number(newThreshold);
	} else if (isChangeThresholdCalldata(transaction.data)) {
		const [newThreshold] = safeInterface.decodeFunctionData("changeThreshold", transaction.data);
		_threshold = Number(newThreshold);
	} else {
		throw new Error("Unexpected transaction");
	}
	return {
		...safe,
		owners: _owners,
		threshold: _threshold
	};
}
/** `undefined` when the proposal no longer applies to the Safe's current owner structure. */
export function getRecoveredSafeInfo(safe, transaction) {
	const transactions = isMultiSendCalldata(transaction.data) ? decodeMultiSendData(transaction.data) : [transaction];
	try {
		return transactions.reduce((acc, cur) => {
			return decodeOwnerManagementTransaction(acc, cur);
		}, safe);
	} catch (e) {
		logError(Errors._811, e);
		return undefined;
	}
}
