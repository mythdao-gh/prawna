import { EligibleEarnTokens } from "./constants.js";
export const vaultTypeToLabel = {
	VaultDeposit: "Deposit",
	VaultRedeem: "Withdraw"
};
export const isEligibleEarnToken = (chainId, tokenAddress) => {
	return EligibleEarnTokens[chainId]?.includes(tokenAddress);
};
