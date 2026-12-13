import { sameAddress } from "../../../../../@safe-global/utils/utils/addresses.js";
import { getDeployedSpendingLimitModuleAddress } from "../../../../../features/spending-limits/public/services/spendingLimitDeployments.js";
import { isSpendingLimitMethod } from "../../../../../utils/transaction-guards.js";
const ALLOWANCE_MODULE_METHODS = [
	"addDelegate",
	"removeDelegate",
	"setAllowance",
	"resetAllowance",
	"deleteAllowance"
];
const paramValue = (dataDecoded, index) => {
	const value = dataDecoded.parameters?.[index]?.value;
	return typeof value === "string" ? value : "";
};
/**
* Reads a multiSend made only of Allowance module calls (and the `enableModule` that turns it on) as spending limit
* changes. Any other action makes it undefined, so a mixed batch never passes as a spending limit one.
*/
export const getSpendingLimitBatch = (txData, chainId) => {
	if (txData?.dataDecoded?.method !== "multiSend") return;
	const actions = txData.dataDecoded.parameters?.[0]?.valueDecoded;
	if (!Array.isArray(actions) || actions.length === 0) return;
	const isAllowanceModule = (address) => !!getDeployedSpendingLimitModuleAddress(chainId, [{ value: address }]);
	const batch = {
		enablesModule: false,
		changes: [],
		removedSpenders: []
	};
	const resets = [];
	for (const { to, dataDecoded } of actions) {
		if (!dataDecoded) return;
		if (dataDecoded.method === "enableModule" && isAllowanceModule(paramValue(dataDecoded, 0))) {
			batch.enablesModule = true;
			continue;
		}
		if (!isAllowanceModule(to) || !ALLOWANCE_MODULE_METHODS.includes(dataDecoded.method)) return;
		if (isSpendingLimitMethod(dataDecoded.method)) {
			batch.changes.push({
				method: dataDecoded.method,
				dataDecoded,
				resetsSpent: false
			});
		} else if (dataDecoded.method === "resetAllowance") {
			resets.push(dataDecoded);
		} else if (dataDecoded.method === "removeDelegate") {
			batch.removedSpenders.push(paramValue(dataDecoded, 0));
		}
	}
	if (batch.changes.length === 0 && batch.removedSpenders.length === 0) return;
	batch.changes = batch.changes.map((change) => ({
		...change,
		resetsSpent: resets.some((reset) => sameAddress(paramValue(reset, 0), paramValue(change.dataDecoded, 0)) && sameAddress(paramValue(reset, 1), paramValue(change.dataDecoded, 1)))
	}));
	return batch;
};
