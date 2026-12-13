import { checksumAddress, sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
import { Safe__factory } from "../../../../stubs/@safe-global__utils__types.js";
import { isMultiSendTxInfo } from "../../../../utils/transaction-guards.js";
const safeInterface = Safe__factory.createInterface();
export function getNewSafeSetup({ txInfo, txData, safe, signerNames = {} }) {
	let ownerAddresses = safe.owners.map((owner) => checksumAddress(owner.value));
	let newThreshold = safe.threshold;
	for (const data of _getTransactionsData(txInfo, txData)) {
		const decodedData = safeInterface.parseTransaction({ data });
		if (!decodedData) {
			continue;
		}
		switch (decodedData.name) {
			case "addOwnerWithThreshold": {
				const [ownerToAdd, thresholdToSet] = decodedData.args;
				ownerAddresses = [...ownerAddresses, checksumAddress(ownerToAdd)];
				newThreshold = Number(thresholdToSet);
				break;
			}
			case "removeOwner": {
				const [, ownerToRemove, thresholdToSet] = decodedData.args;
				ownerAddresses = ownerAddresses.filter((owner) => !sameAddress(owner, ownerToRemove));
				newThreshold = Number(thresholdToSet);
				break;
			}
			case "swapOwner": {
				const [, ownerToRemove, ownerToAdd] = decodedData.args;
				ownerAddresses = ownerAddresses.map((owner) => sameAddress(owner, ownerToRemove) ? checksumAddress(ownerToAdd) : owner);
				break;
			}
			case "changeThreshold": {
				const [thresholdToSet] = decodedData.args;
				newThreshold = Number(thresholdToSet);
				break;
			}
			default: {
				break;
			}
		}
	}
	const newOwners = ownerAddresses.map((address) => ({
		value: address,
		name: signerNames[address] || undefined
	}));
	return {
		newOwners,
		newThreshold
	};
}
export function _getTransactionsData(txInfo, txData) {
	let transactions;
	if (!isMultiSendTxInfo(txInfo)) {
		transactions = [txData?.hexData];
	} else {
		transactions = [];
		if (Array.isArray(txData?.dataDecoded?.parameters?.[0].valueDecoded)) {
			transactions = txData?.dataDecoded?.parameters?.[0].valueDecoded.map(({ data }) => data);
		}
	}
	return transactions.filter((x) => x != null);
}
