import { AllowanceModule__factory } from "../../../stubs/@safe-global__utils__types.js";
import { getDeployment, getLatestSpendingLimitAddress, getDeployedSpendingLimitModuleAddress } from "../public/services/spendingLimitDeployments.js";
// Re-export for convenience (used by other services in this feature)
export { getLatestSpendingLimitAddress, getDeployedSpendingLimitModuleAddress };
export const getSpendingLimitContract = (chainId, modules, provider) => {
	const allowanceModuleDeployment = getDeployment(chainId, modules);
	if (!allowanceModuleDeployment) {
		throw new Error(`AllowanceModule contract not found`);
	}
	const contractAddress = allowanceModuleDeployment.networkAddresses[chainId];
	return AllowanceModule__factory.connect(contractAddress, provider);
};
export const getSpendingLimitInterface = () => {
	return AllowanceModule__factory.createInterface();
};
