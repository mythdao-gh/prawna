export const GATEWAY_TAG_TYPES = [
	"Submissions",
	"SafeOverviews",
	"SpendingLimits"
];
/** Lowercased, so the checksummed and the lowercase address of a Safe name the same cache entry. */
export const makeSpendingLimitsTag = (chainId, safeAddress) => `${chainId}:${safeAddress.toLowerCase()}`;
