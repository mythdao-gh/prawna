import uniqBy from "../../../../../stubs/lodash.js";
import { sameAddress } from "../../../../../@safe-global/utils/utils/addresses.js";
import { isActiveAllowlistPolicy, isSamePolicySafe, isSpendingLimitPolicy } from "../../../../../@safe-global/views/features/spaces/components/Policies/types.js";
/** The rules the guard enforces on a Safe now: the live allowlist, or none once an applied removal deleted them. */
const findAllowlistInForce = (policies, safe) => policies.find((policy) => isActiveAllowlistPolicy(policy) && !policy.scheduledChange && isSamePolicySafe(policy.safe, safe));
/** The tokens of a spending limit that are not tokens of the allowlist, which its guard refuses to let a spender send. */
export const getAllowlistBlock = (spendingLimit, allowlist) => {
	// Without the guard in the module slot, a spender's transfer never reaches the allowlist.
	if (!allowlist?.spendingLimitsCovered) return undefined;
	const tokens = uniqBy(spendingLimit.data.spenders.flatMap(({ allowances }) => allowances.map(({ token }) => token)), ({ address }) => address.toLowerCase());
	const blocked = tokens.filter(({ address }) => !allowlist.data.entries.some(({ token }) => sameAddress(token.address, address)));
	if (blocked.length === 0) return undefined;
	return {
		allowlistId: allowlist.id,
		tokens: blocked,
		blocksAll: blocked.length === tokens.length
	};
};
/** Each enforced spending limit with the tokens that the allowlist in force on its Safe blocks. */
export const withAllowlistBlocks = (policies) => policies.map((policy) => {
	if (!isSpendingLimitPolicy(policy) || policy.status !== "active" || !policy.enabled) return policy;
	const allowlistBlock = getAllowlistBlock(policy, findAllowlistInForce(policies, policy.safe));
	return allowlistBlock ? {
		...policy,
		allowlistBlock
	} : policy;
});
