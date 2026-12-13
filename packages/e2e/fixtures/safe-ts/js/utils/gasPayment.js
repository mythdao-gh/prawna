export const SPONSORED_OPTIONS = [
	"NO_FEE_CAMPAIGN",
	"FREE_DAILY_LIMIT",
	"SUBSCRIPTION"
];
const isOffered = (option, { chainOptions, excluded }) => chainOptions.includes(option) && !excluded.has(option);
const getCampaignOffer = (inputs) => {
	const { campaign } = inputs;
	if (!isOffered("NO_FEE_CAMPAIGN", inputs) || !campaign.isEligible) return null;
	const disabledReason = campaign.isGasTooHigh ? "GAS_TOO_HIGH" : campaign.remaining === 0 ? "LIMIT_REACHED" : null;
	return {
		option: "NO_FEE_CAMPAIGN",
		disabledReason,
		remaining: campaign.remaining,
		limit: campaign.limit
	};
};
const getDailyOffer = (inputs) => {
	if (!isOffered("FREE_DAILY_LIMIT", inputs) || !(inputs.daily && inputs.daily.remaining > 0)) return null;
	// On a chain without the plan the offer does not wait for it, so isPro stays unknown while it loads or after the lookup failed.
	const isPro = inputs.pro.isLoading || inputs.pro.isError ? null : inputs.pro.isPro;
	return {
		option: "FREE_DAILY_LIMIT",
		disabledReason: null,
		relays: inputs.daily,
		isPro
	};
};
const getSubscriptionOffer = (inputs) => {
	const { pro } = inputs;
	if (!isOffered("SUBSCRIPTION", inputs) || !pro.isPro || !pro.spaceId) return null;
	return {
		option: "SUBSCRIPTION",
		disabledReason: pro.left === 0 ? "LIMIT_REACHED" : null,
		spaceId: pro.spaceId,
		left: pro.left,
		meter: pro.meter
	};
};
export const selectSponsoredOffer = (inputs) => {
	if (inputs.isRefundTx || !inputs.walletCanRelay) return {
		offer: null,
		showsProUpsell: false
	};
	const { pro, chainOptions, daily } = inputs;
	// A Safe on a plan spends only its plan, even once the plan is spent or refused.
	const isPlanSponsored = chainOptions.includes("SUBSCRIPTION") && pro.isPro;
	const offer = isPlanSponsored ? getSubscriptionOffer(inputs) : getCampaignOffer(inputs) ?? getDailyOffer(inputs);
	const showsProUpsell = !offer && pro.isEnabled && !pro.isPro && !pro.isError && chainOptions.includes("FREE_DAILY_LIMIT") && chainOptions.includes("SUBSCRIPTION") && daily?.remaining === 0;
	return {
		offer,
		showsProUpsell
	};
};
export const getGasPayment = (offer, method) => {
	if (!offer || offer.disabledReason || method === "WALLET") return {
		gasPayer: "WALLET",
		sponsorSpaceId: null
	};
	return {
		gasPayer: offer.option,
		sponsorSpaceId: offer.option === "SUBSCRIPTION" ? offer.spaceId : null
	};
};
