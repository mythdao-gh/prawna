const isChoiceAvailable = (candidate, { step, hasSponsoredOffer, isSafeOptionShown }) => candidate === "WALLET" || candidate === "SPONSORED" && hasSponsoredOffer && step === "execute" || candidate === "PAY_FROM_SAFE" && isSafeOptionShown;
/** Locked payload → the signer's pick → a sponsor at execution → the remembered pick → the wallet. */
export const resolveChoice = ({ isLocked, explicitChoice, preferredChoice, ...availability }) => {
	if (isLocked) return "PAY_FROM_SAFE";
	if (isChoiceAvailable(explicitChoice, availability)) return explicitChoice;
	if (availability.hasSponsoredOffer && availability.step === "execute") return "SPONSORED";
	if (isChoiceAvailable(preferredChoice, availability)) return preferredChoice;
	return "WALLET";
};
const safeOrWallet = (choice) => ({
	kind: "choice",
	value: choice === "PAY_FROM_SAFE" ? "PAY_FROM_SAFE" : "WALLET",
	options: ["PAY_FROM_SAFE", "WALLET"]
});
export const buildPayerControl = ({ isLocked, step, planState, offersSafeToggle, hasSponsoredOffer, choice }) => {
	if (isLocked) return {
		kind: "locked",
		value: "PAY_FROM_SAFE"
	};
	if (step === "sign") {
		if (planState === "PRO_SPONSORED_LEFT") return {
			kind: "locked",
			value: "SPONSORED"
		};
		if (offersSafeToggle) return safeOrWallet(choice);
		return {
			kind: "locked",
			value: "WALLET"
		};
	}
	if (hasSponsoredOffer) {
		return {
			kind: "choice",
			value: choice === "SPONSORED" ? "SPONSORED" : "WALLET",
			options: ["SPONSORED", "WALLET"]
		};
	}
	if (offersSafeToggle) return safeOrWallet(choice);
	return {
		kind: "locked",
		value: "WALLET"
	};
};
/** At execution the offer decides the strip; at signing the Workspace meter, where the chain sponsors plans. */
export const buildFooter = ({ offer, chainSponsorsPlans, planState, left, meter }) => {
	if (offer?.option === "SUBSCRIPTION") {
		return {
			kind: "counter",
			left: offer.left,
			quota: offer.meter?.quota ?? null,
			resetsAt: offer.meter?.resetsAt ?? null,
			isSubscription: true
		};
	}
	if (offer?.option === "FREE_DAILY_LIMIT") {
		return {
			kind: "counter",
			left: offer.relays?.remaining ?? null,
			quota: offer.relays?.limit ?? null,
			resetsAt: null,
			isSubscription: false
		};
	}
	if (offer?.option === "NO_FEE_CAMPAIGN") {
		return {
			kind: "campaign",
			left: offer.remaining,
			limit: offer.limit
		};
	}
	if (!chainSponsorsPlans) return { kind: "none" };
	if (planState === "FREE") return { kind: "upsell" };
	return {
		kind: "counter",
		left,
		quota: meter?.quota ?? null,
		resetsAt: meter?.resetsAt ?? null,
		isSubscription: true
	};
};
