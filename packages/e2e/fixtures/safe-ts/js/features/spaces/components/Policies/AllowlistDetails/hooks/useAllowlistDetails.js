import { useMemo } from "../../../../../../stubs/react.js";
import { skipToken } from "../../../../../../stubs/@reduxjs__toolkit__query.js";
import { useGetSafeOverviewQuery } from "../../../../../../store/api/gateway/index.js";
import { useIsWalletProposerOfSafe } from "../../hooks/useIsWalletProposerOfSafe.js";
import { usePolicyDetailsBase } from "../../hooks/usePolicyDetailsBase.js";
import { getAllowlistRowRecipients } from "../../utils/allowlistIslands.js";
import { getPolicyStatus, isSamePolicySafe, isSpendingLimitPolicy } from "../../../../../../@safe-global/views/features/spaces/components/Policies/types.js";
const ENFORCED_BY = "Safe policy contract";
export const useAllowlistDetails = (policy, policies) => {
	const { chainId, address: safeAddress } = policy.safe;
	// A change's removed recipients are listed too, so they need names as well.
	const recipients = useMemo(() => getAllowlistRowRecipients(policy.data), [policy.data]);
	const base = usePolicyDetailsBase(policy.safe, recipients);
	const isProposer = useIsWalletProposerOfSafe(policy.safe, { skip: base.viewer.isSigner });
	const uncoveredSpendingLimitCount = useMemo(() => {
		if (policy.spendingLimitsCovered) return undefined;
		let count = 0;
		for (const other of policies) {
			if (!isSpendingLimitPolicy(other) || getPolicyStatus(other) !== "active") continue;
			if (!isSamePolicySafe(other.safe, {
				chainId,
				address: safeAddress
			})) continue;
			count += other.data.spenders.reduce((sum, { isActive, allowances }) => isActive === false ? sum : sum + allowances.length, 0);
		}
		return count;
	}, [
		policy.spendingLimitsCovered,
		policies,
		chainId,
		safeAddress
	]);
	const { currentData: safeOverview } = useGetSafeOverviewQuery(policy.scheduledChange || policy.awaitingGuardRemoval ? {
		chainId,
		safeAddress
	} : skipToken);
	const signatures = safeOverview ? {
		threshold: safeOverview.threshold,
		owners: safeOverview.owners.length
	} : undefined;
	return {
		...base,
		viewer: {
			...base.viewer,
			isProposer
		},
		overview: { enforcedBy: ENFORCED_BY },
		uncoveredSpendingLimitCount,
		signatures
	};
};
