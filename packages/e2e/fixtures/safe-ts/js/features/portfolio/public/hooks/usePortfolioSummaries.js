import { useCallback, useMemo } from "../../../../stubs/react.js";
import { skipToken } from "../../../../stubs/@reduxjs__toolkit__query.js";
import { portfolioSummariesRtkApi, usePortfolioGetSummariesForManyQuery } from "../../../../@safe-global/store/gateway/portfolioSummaries/index.js";
import { FEATURES, hasFeature } from "../../../../@safe-global/utils/utils/chains.js";
import useChains from "../../../../hooks/useChains.js";
import { useAppSelector } from "../../../../store/index.js";
import { selectCurrency, selectTokenList } from "../../../../store/settingsSlice.js";
import { makeSafeOverviewTag, makeSafeTag } from "../../../../store/api/gateway/index.js";
import { isTrustedTokenList } from "../../../../utils/tokenList.js";
const toSortedSafeIds = (safes) => Array.from(new Set(safes.map((safe) => makeSafeTag(safe.chainId, safe.address)))).sort();
// The token list setting is global, but a chain without a default token list always loads all tokens, so one list of Safes can need both values
const splitByTrusted = (safes, enabledChains, tokenList) => {
	const enabledSafes = safes.filter((safe) => enabledChains.has(safe.chainId));
	const isTrusted = (safe) => {
		const chain = enabledChains.get(safe.chainId);
		return chain !== undefined && isTrustedTokenList(chain, tokenList);
	};
	return {
		trusted: toSortedSafeIds(enabledSafes.filter(isTrusted)),
		untrusted: toSortedSafeIds(enabledSafes.filter((safe) => !isTrusted(safe)))
	};
};
const summaryKey = (trusted, chainId, address) => `${trusted}:${makeSafeOverviewTag(chainId, address)}`;
// Every cached summaries list in the user's currency, from any screen
const selectCachedSummaries = (state) => {
	const currency = selectCurrency(state);
	const { util, endpoints } = portfolioSummariesRtkApi;
	return util.selectCachedArgsForQuery(state, "portfolioGetSummariesForMany").filter((args) => args.currency === currency).flatMap((args) => {
		const { data, fulfilledTimeStamp } = endpoints.portfolioGetSummariesForMany.select(args)(state);
		return data && fulfilledTimeStamp ? [{
			trusted: args.trusted,
			summaries: data,
			fetchedAt: fulfilledTimeStamp
		}] : [];
	});
};
const isSameCache = (a, b) => a.length === b.length && a.every((entry, i) => entry.summaries === b[i].summaries && entry.fetchedAt === b[i].fetchedAt);
const snapshotTime = ({ summary }) => summary.snapshot ? Date.parse(summary.snapshot.updatedAt) : NaN;
// CGW's snapshot time orders totals even when a slow request lands last; the fetch time only breaks ties or covers tx_service rows
const isNewer = (candidate, current) => {
	const candidateTime = snapshotTime(candidate);
	const currentTime = snapshotTime(current);
	if (!Number.isNaN(candidateTime) && !Number.isNaN(currentTime) && candidateTime !== currentTime) {
		return candidateTime > currentTime;
	}
	return candidate.fetchedAt > current.fetchedAt;
};
const pickNewest = (cached) => {
	const newest = new Map();
	for (const { trusted, summaries, fetchedAt } of cached) {
		for (const summary of summaries) {
			const key = summaryKey(trusted, summary.chainId, summary.address);
			const current = newest.get(key);
			const candidate = {
				summary,
				fetchedAt
			};
			if (!current || isNewer(candidate, current)) newest.set(key, candidate);
		}
	}
	return newest;
};
/** Summaries of the Safes on PORTFOLIO_SUMMARIES chains; `getSummary` returns the newest one any screen fetched. */
const usePortfolioSummaries = (safes) => {
	const { configs } = useChains();
	const currency = useAppSelector(selectCurrency);
	const tokenList = useAppSelector(selectTokenList);
	const cached = useAppSelector(selectCachedSummaries, isSameCache);
	const enabledChains = useMemo(() => new Map(configs.filter((chain) => hasFeature(chain, FEATURES.PORTFOLIO_SUMMARIES)).map((chain) => [chain.chainId, chain])), [configs]);
	const requestedSafes = useMemo(() => splitByTrusted(safes, enabledChains, tokenList), [
		safes,
		enabledChains,
		tokenList
	]);
	// Not polled: CGW caches the snapshot briefly, so each poll would be a paid Zerion call (see useRefetchBalances)
	const trustedQuery = usePortfolioGetSummariesForManyQuery(requestedSafes.trusted.length > 0 ? {
		safes: requestedSafes.trusted,
		currency,
		trusted: true
	} : skipToken);
	const untrustedQuery = usePortfolioGetSummariesForManyQuery(requestedSafes.untrusted.length > 0 ? {
		safes: requestedSafes.untrusted,
		currency,
		trusted: false
	} : skipToken);
	const newestSummaries = useMemo(() => pickNewest(cached), [cached]);
	const isEnabled = useCallback((chainId) => enabledChains.has(chainId), [enabledChains]);
	const getSummary = useCallback((chainId, address) => {
		const chain = enabledChains.get(chainId);
		if (!chain) return undefined;
		return newestSummaries.get(summaryKey(isTrustedTokenList(chain, tokenList), chainId, address))?.summary;
	}, [
		enabledChains,
		newestSummaries,
		tokenList
	]);
	// currentData, not data: data keeps the previous args' result after a token list, currency or Safe change
	const isLoading = trustedQuery.isFetching && !trustedQuery.currentData || untrustedQuery.isFetching && !untrustedQuery.currentData;
	return useMemo(() => ({
		isEnabled,
		getSummary,
		isLoading
	}), [
		isEnabled,
		getSummary,
		isLoading
	]);
};
export default usePortfolioSummaries;
