import { flattenSafeAccounts, groupSafeAccounts } from "../../SafeAccountSelector/utils.js";
import { isSamePolicySafe } from "../../../../../../@safe-global/views/features/spaces/components/Policies/types.js";
/** Disables, rather than drops, every per-chain entry off `chainIds`; a reason the entry already has is kept. */
export const markSafeAccountsOffChains = (entries, chainIds, reason) => groupSafeAccounts(flattenSafeAccounts([...entries]).map((option) => chainIds.has(option.chainId) || option.ineligibleReason ? option : {
	...option,
	ineligibleReason: reason
}));
/** Disables every per-chain entry of a Safe in `safes`; a reason the entry already has is kept. */
export const markSafeAccountsOf = (entries, safes, reason) => groupSafeAccounts(flattenSafeAccounts([...entries]).map((option) => option.ineligibleReason || !safes.some((safe) => isSamePolicySafe(safe, {
	chainId: option.chainId,
	address: option.address
})) ? option : {
	...option,
	ineligibleReason: reason
}));
