import { isSpendingLimitPolicy } from "../types.js";
/** The distinct tokens across every spender. A proposer grant governs no tokens. */
export const getPolicyTokens = (policy) => {
	if (!isSpendingLimitPolicy(policy)) return [];
	const byAddress = new Map();
	for (const spender of policy.data.spenders) {
		for (const { token } of spender.allowances) {
			byAddress.set(token.address.toLowerCase(), token);
		}
	}
	return [...byAddress.values()];
};
