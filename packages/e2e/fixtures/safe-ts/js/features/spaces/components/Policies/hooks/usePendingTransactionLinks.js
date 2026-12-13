import { sameAddress } from "../../../../../@safe-global/utils/utils/addresses.js";
import { AppRoutes } from "../../../../../config/routes.js";
import { useChain } from "../../../../../hooks/useChains.js";
import useOrigin from "../../../../../hooks/useOrigin.js";
import { useUrlSpaceId, withSpaceIdInUrl } from "../../../../../hooks/useUrlSpaceId.js";
import { getPendingTxId } from "../utils/mapPendingPolicies.js";
import { usePendingPolicyTransaction } from "../SpendingLimitDetails/hooks/usePendingPolicyTransaction.js";
/** The queued transaction's links, fresh signatures and outcome, for any drawer that shows a pending policy. */
export const usePendingTransactionLinks = (policy, viewer, isUnlisted = false) => {
	const { chainId, address: safeAddress } = policy.safe;
	const origin = useOrigin();
	const chain = useChain(chainId);
	const spaceId = useUrlSpaceId();
	const { txSummary, confirmedBy, confirmationsSubmitted, outcome, onRetry } = usePendingPolicyTransaction(policy, isUnlisted);
	const txId = getPendingTxId(policy);
	// An activating row was already seen executed, before its transaction has loaded.
	const resolvedOutcome = outcome ?? (policy.status === "activating" ? "executed" : undefined);
	const txPath = chain ? `${AppRoutes.transactions.tx}?safe=${chain.shortName}:${safeAddress}&id=${txId}` : undefined;
	// Held until the transaction loads, so a signer who already signed is never offered Review.
	const reviewTransactionHref = txPath && txSummary && !isUnlisted ? withSpaceIdInUrl(txPath, spaceId) : undefined;
	const hasSigned = txSummary ? confirmedBy.some((signer) => sameAddress(signer, viewer.address)) : undefined;
	return {
		confirmationsSubmitted,
		viewer: {
			...viewer,
			hasSigned
		},
		// Shared links leave the Space out on purpose: their recipient may not be a member of it.
		transactionLink: txPath ? `${origin}${txPath}` : undefined,
		reviewTransactionHref,
		onRetry,
		outcome: resolvedOutcome,
		txSummary
	};
};
