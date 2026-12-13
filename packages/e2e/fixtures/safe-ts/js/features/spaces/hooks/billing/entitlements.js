const getMeter = (data, feature) => {
	const entitlement = data?.entitlements.find((candidate) => candidate.feature === feature);
	return entitlement?.type === "metered" ? {
		used: entitlement.used,
		quota: entitlement.quota,
		resetsAt: entitlement.resetsAt
	} : null;
};
export const getSeatsMeter = (data) => {
	const meter = getMeter(data, "safe_seats");
	return meter && {
		used: meter.used,
		quota: meter.quota
	};
};
/** Sponsored transactions of the current cycle; `resetsAt` says when the count restarts. */
export const getSponsoredTxsMeter = (data) => getMeter(data, "sponsored_transactions");
/** The plan grants `feature`; a key the response does not carry counts as not granted. */
export const isEntitled = (data, feature) => data?.entitlements.some((entitlement) => entitlement.feature === feature && entitlement.enabled) ?? false;
