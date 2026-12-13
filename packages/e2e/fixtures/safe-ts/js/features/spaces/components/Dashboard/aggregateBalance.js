import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
/** Workspace total: summaries on flagged chains (testnets left out, overview when missing), overviews elsewhere. */
export const aggregateBalance = (safes, overviews, summaries, testnetChainIds) => safes.reduce((total, { chainId, address }) => {
	const usesSummary = summaries.isEnabled(chainId);
	if (usesSummary && testnetChainIds.has(chainId)) return total;
	const overview = overviews?.find((o) => o.chainId === chainId && sameAddress(o.address.value, address));
	const fiatTotal = (usesSummary ? summaries.getSummary(chainId, address)?.fiatTotal : undefined) ?? overview?.fiatTotal;
	return total + Number(fiatTotal ?? 0);
}, 0);
