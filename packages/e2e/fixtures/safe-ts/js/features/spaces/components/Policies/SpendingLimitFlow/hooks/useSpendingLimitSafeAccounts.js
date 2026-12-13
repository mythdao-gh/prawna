import { useMemo } from "../../../../../../stubs/react.js";
import { FEATURES, hasFeature } from "../../../../../../@safe-global/utils/utils/chains.js";
import useChains from "../../../../../../hooks/useChains.js";
import { getLatestSpendingLimitAddress } from "../../../../../spending-limits/public/services/spendingLimitDeployments.js";
import { useEligibleSafeAccounts } from "../../SafeAccountSelector/hooks/useEligibleSafeAccounts.js";
import { markSafeAccountsOf, markSafeAccountsOffChains } from "../utils/safeAccounts.js";
import { useActiveAllowlistSafes } from "./useActiveAllowlistSafes.js";
export const useSpendingLimitChainSets = () => {
	const { configs, loading } = useChains();
	return useMemo(() => {
		const creatableChains = configs.filter((chain) => hasFeature(chain, FEATURES.SPENDING_LIMIT) && !!getLatestSpendingLimitAddress(chain.chainId));
		return {
			isLoading: !!loading,
			creatable: new Set(creatableChains.map((chain) => chain.chainId)),
			indexed: new Set(creatableChains.filter((chain) => hasFeature(chain, FEATURES.POLICY_INDEXER_SPENDING_LIMIT)).map((chain) => chain.chainId))
		};
	}, [configs, loading]);
};
/**
* `useEligibleSafeAccounts` with no row dropped: a Safe that cannot take a limit, on its chain or because its
* recipient allowlist refuses the change, is disabled with a reason instead.
*/
export const useSpendingLimitSafeAccounts = () => {
	const eligible = useEligibleSafeAccounts();
	const { creatable, indexed, isLoading: isChainsLoading } = useSpendingLimitChainSets();
	const allowlisted = useActiveAllowlistSafes();
	const isLoading = isChainsLoading || allowlisted.isLoading;
	const accounts = useMemo(() => {
		if (isLoading) return [];
		const offChains = markSafeAccountsOffChains(eligible.accounts, creatable, "no-spending-limits");
		const unindexed = markSafeAccountsOffChains(offChains, indexed, "unsupported-chain");
		return markSafeAccountsOf(unindexed, allowlisted.safes, "allowlist-active");
	}, [
		eligible.accounts,
		creatable,
		indexed,
		allowlisted.safes,
		isLoading
	]);
	return {
		...eligible,
		accounts,
		isLoading: eligible.isLoading || isLoading
	};
};
