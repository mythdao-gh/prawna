import { sameAddress } from "../../../../../utils/utils/addresses.js";
export const isSamePolicySafe = (a, b) => a.chainId === b.chainId && sameAddress(a.address, b.address);
export const isPendingPolicy = (policy) => policy.status === "pending" || policy.status === "activating" || policy.status === "failed";
export const isSpendingLimitPolicy = (policy) => policy.type === "spending-limit";
export const isProposerPolicy = (policy) => policy.type === "proposer";
export const isAllowlistPolicy = (policy) => policy.type === "allowlist";
export const isActiveAllowlistPolicy = (policy) => isAllowlistPolicy(policy) && policy.status === "active";
export const hasRecoveryData = (policy) => policy.type === "recovery";
/**
* The status a row renders. A module that is present but not enabled is shown as unenforced.
* Calling it active would tell the user the Safe is protected when it is not.
*/
export const getPolicyStatus = (policy) => {
	if (isPendingPolicy(policy)) return policy.status;
	if (policy.enabled && policy.type === "spending-limit" && policy.allowlistBlock) {
		return policy.allowlistBlock.blocksAll ? "blocked" : "partially-blocked";
	}
	if (policy.enabled) return "active";
	// A proposer grant has no module to switch on, so one that is not in force was never activated.
	return isProposerPolicy(policy) ? "not-activated" : "unenforced";
};
