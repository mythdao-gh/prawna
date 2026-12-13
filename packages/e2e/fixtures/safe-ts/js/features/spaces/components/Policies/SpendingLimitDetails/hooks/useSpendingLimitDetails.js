import { useMemo } from "../../../../../../stubs/react.js";
import { usePolicyDetailsBase } from "../../hooks/usePolicyDetailsBase.js";
import { formatLastUpdated } from "../../../../../../@safe-global/views/features/spaces/components/Policies/SpendingLimitDrawer/format.js";
const ENFORCED_BY = "Safe allowance module";
export const useSpendingLimitDetails = (policy) => {
	const spenders = useMemo(() => policy.data.spenders.map(({ spender }) => spender), [policy.data.spenders]);
	const base = usePolicyDetailsBase(policy.safe, spenders);
	const lastUpdated = policy.status === "active" ? formatLastUpdated(policy.data.spenders) : undefined;
	return {
		...base,
		overview: {
			enforcedBy: ENFORCED_BY,
			lastUpdated
		}
	};
};
