import { getPolicyTokens as getSpendingLimitTokens } from "../../../../../@safe-global/views/features/spaces/components/Policies/utils/policyTokens.js";
import { isAllowlistPolicy } from "../../../../../@safe-global/views/features/spaces/components/Policies/types.js";
/**
* The distinct tokens across every spender or allowlist entry. A proposer grant governs no tokens. A removal leaves an
* allowlist none, so its row names the tokens it removes.
*/
export const getPolicyTokens = (policy) => {
	if (!isAllowlistPolicy(policy)) return getSpendingLimitTokens(policy);
	const { entries, baseline } = policy.data;
	const byAddress = new Map((entries.length === 0 && baseline ? baseline : entries).map(({ token }) => [token.address.toLowerCase(), token]));
	return [...byAddress.values()];
};
