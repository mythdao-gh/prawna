import { isAllowlistPolicy, isSamePolicySafe } from "../../../../../../@safe-global/views/features/spaces/components/Policies/types.js";
import { flattenSafeAccounts, groupSafeAccounts } from "../../SafeAccountSelector/utils.js";
/** The state in which the allowlist's panel offers Edit, as long as no row of a change stands beside it. */
const isEditable = (policy) => policy.status === "active" && policy.enabled && policy.enforcement.via === "guard" && !policy.scheduledChange && !policy.awaitingGuardRemoval;
/** A first setup that is not in force yet: queued, executed but not indexed, or waiting out the guard's delay. */
const isWaitingSetup = (policy) => policy.status === "active" ? policy.scheduledChange?.operation === "create" : policy.operation === "create" && policy.status !== "failed";
/** Its guard is not in the transaction slot, a case the spec leaves open: the setup keeps handling it as it did. */
const isUnenforced = (policy) => policy.status === "active" && !policy.enabled && !policy.scheduledChange && !policy.awaitingGuardRemoval;
/** A failed first setup left no allowlist behind. */
const isLeftover = (policy) => policy.status === "failed" && policy.operation === "create";
const allowlistsOf = (policies, safe) => policies.filter((policy) => isAllowlistPolicy(policy) && isSamePolicySafe(policy.safe, safe) && !isLeftover(policy));
/** The Safe's allowlist when it can be edited now: a setup on that Safe becomes its edit. */
export const findEditableAllowlist = (policies, safe) => {
	const [allowlist, ...changes] = allowlistsOf(policies, safe);
	return allowlist && changes.length === 0 && isEditable(allowlist) ? allowlist : undefined;
};
/** Why the setup can't take the Safe: it has an allowlist that is not in force yet, or one that can't be edited now. */
export const getExistingAllowlistReason = (policies, safe) => {
	const rows = allowlistsOf(policies, safe);
	if (rows.length === 0 || findEditableAllowlist(policies, safe)) return undefined;
	if (rows.some(isWaitingSetup)) return "allowlist-setup-pending";
	if (rows.every(isUnenforced)) return undefined;
	return "allowlist-change-pending";
};
/** Disables every Safe that already has an allowlist the setup can't open as an edit; a reason it has is kept. */
export const markExistingAllowlists = (entries, policies) => groupSafeAccounts(flattenSafeAccounts([...entries]).map((option) => {
	if (option.ineligibleReason) return option;
	const reason = getExistingAllowlistReason(policies, {
		chainId: option.chainId,
		address: option.address
	});
	return reason ? {
		...option,
		ineligibleReason: reason
	} : option;
}));
