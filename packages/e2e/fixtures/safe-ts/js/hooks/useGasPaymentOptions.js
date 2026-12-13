import { useCallback, useMemo, useState } from "../stubs/react.js";
import { getGasPaymentOptions } from "../@safe-global/utils/utils/gasPaymentOptions.js";
import { isPaidFromSafe } from "../@safe-global/utils/utils/isPaidFromSafe.js";
import { useCurrentChain } from "./useChains.js";
import { useRelaysBySafe } from "./useRemainingRelays.js";
import useWalletCanRelay from "./useWalletCanRelay.js";
import { useSafeSponsoredTxs } from "../features/spaces/public/hooks/useSafeSponsoredTxs.js";
import { useGasTooHigh } from "../features/no-fee-campaign/public/hooks/useGasTooHigh.js";
import { useIsNoFeeCampaignEnabled } from "../features/no-fee-campaign/public/hooks/useIsNoFeeCampaignEnabled.js";
import { useNoFeeCampaignEligibility } from "../features/no-fee-campaign/public/hooks/useNoFeeCampaignEligibility.js";
import { selectSponsoredOffer } from "../utils/gasPayment.js";
/** The one sponsored gas payment option to offer for this transaction, or the Pro upsell. */
export const useGasPaymentOptions = ({ safeTx, isBatch = false }) => {
	const chain = useCurrentChain();
	const [relays, , isRelaysLoading] = useRelaysBySafe();
	const { isEnabled, isPro, left, meter, spaceId, isLoading: isProLoading, isError } = useSafeSponsoredTxs();
	const campaign = useNoFeeCampaignEligibility();
	const isCampaignEnabled = useIsNoFeeCampaignEnabled();
	const isGasTooHigh = !!useGasTooHigh(safeTx);
	const [walletCanRelay, , isWalletCheckLoading] = useWalletCanRelay(isBatch ? undefined : safeTx);
	const [excluded, setExcluded] = useState(new Set());
	// A batch sends no gas estimate, so the campaign's gas cap cannot be enforced on it.
	const chainOptions = useMemo(() => getGasPaymentOptions(chain).filter((option) => !isBatch || option !== "NO_FEE_CAMPAIGN"), [chain, isBatch]);
	const isRefundTx = !!safeTx && isPaidFromSafe(safeTx.data);
	const canWalletRelay = isBatch || walletCanRelay === true;
	const isCampaignEligible = !!isCampaignEnabled && !!campaign.isEligible && !campaign.blockedAddress;
	const { offer, showsProUpsell } = useMemo(() => selectSponsoredOffer({
		chainOptions,
		isRefundTx,
		walletCanRelay: canWalletRelay,
		campaign: {
			isEligible: isCampaignEligible,
			remaining: campaign.remaining ?? 0,
			limit: campaign.limit ?? 0,
			isGasTooHigh
		},
		daily: relays,
		pro: {
			isEnabled,
			isPro,
			isLoading: isProLoading,
			isError,
			left,
			meter,
			spaceId
		},
		excluded
	}), [
		chainOptions,
		isRefundTx,
		canWalletRelay,
		isCampaignEligible,
		campaign.remaining,
		campaign.limit,
		isGasTooHigh,
		relays,
		isEnabled,
		isPro,
		isProLoading,
		isError,
		left,
		meter,
		spaceId,
		excluded
	]);
	// Only a source that can still change the answer holds the offer back.
	const isSettling = !isBatch && isWalletCheckLoading || chainOptions.includes("NO_FEE_CAMPAIGN") && campaign.isLoading || chainOptions.includes("FREE_DAILY_LIMIT") && isRelaysLoading || chainOptions.includes("SUBSCRIPTION") && isProLoading;
	const exclude = useCallback((options) => {
		setExcluded((current) => new Set([...current, ...options]));
	}, []);
	return {
		offer: isSettling ? null : offer,
		showsProUpsell: isSettling ? false : showsProUpsell,
		exclude
	};
};
