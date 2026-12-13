import { apiSliceWithChainsConfig, chainsAdapter } from "../../../@safe-global/store/gateway/index.js";
import { sameAddress } from "../../../@safe-global/utils/utils/addresses.js";
import { FEATURES, hasFeature } from "../../../@safe-global/utils/utils/chains.js";
import { selectCurrency, selectTokenList } from "../../settingsSlice.js";
import { CONFIG_SERVICE_KEY } from "../../../config/constants.js";
import { isTrustedTokenList } from "../../../utils/tokenList.js";
import { asError } from "../../../@safe-global/utils/services/exceptions/utils.js";
import { delay } from "../../../@safe-global/utils/utils/helpers.js";
import { makeSafeTag, makeSafeOverviewTag } from "./index.js";
import { additionalSafesRtkApi } from "../../../@safe-global/store/gateway/safes/index.js";
export const SAFE_OVERVIEWS_BATCH_WINDOW_MS = 300;
// High so only a hung or failing chain configs request hits it; a miss sends trusted=false (a Zerion call per Safe)
export const CHAINS_WAIT_CAP_MS = 1e4;
const selectChains = apiSliceWithChainsConfig.endpoints.getChainsConfigV2.select(CONFIG_SERVICE_KEY);
// A cold load can ask for overviews before the chain configs arrive: wait for them (capped) to send the right trusted
const waitForLoadingChains = async ({ dispatch, getState }) => {
	if (selectChains(getState()).data) return;
	const running = dispatch(apiSliceWithChainsConfig.util.getRunningQueryThunk("getChainsConfigV2", CONFIG_SERVICE_KEY));
	if (running) await Promise.race([running, delay(CHAINS_WAIT_CAP_MS)]);
};
// `state` is untyped: RootState would be circular, as these endpoints are part of it. Flag overrides don't apply.
const getOverviewTrusted = (state, chainId) => {
	const rootState = state;
	const { data } = selectChains(rootState);
	const chain = data ? chainsAdapter.getSelectors().selectById(data, chainId) : undefined;
	if (!chain || !hasFeature(chain, FEATURES.PORTFOLIO_SUMMARIES)) return false;
	return isTrustedTokenList(chain, selectTokenList(rootState));
};
/** Whether any chain sends a token-list-dependent `trusted` with its overviews. */
export const hasPortfolioSummariesChain = (state) => {
	const { data } = selectChains(state);
	if (!data) return false;
	return chainsAdapter.getSelectors().selectAll(data).some((chain) => hasFeature(chain, FEATURES.PORTFOLIO_SUMMARIES));
};
class SafeOverviewFetcher {
	requestQueue = [];
	fetchTimeout = null;
	async fetchSafeOverviews({ safeIds, walletAddress, currency, trusted, dispatch }) {
		// forceRefetch so a cache invalidation (e.g. after a tx) re-runs the wrapping
		// query AND bypasses the inner cache, otherwise the inner entry — unsubscribed
		// here — would return stale data and the displayed balance would not update.
		const queryThunk = additionalSafesRtkApi.endpoints.safesGetOverviewForMany.initiate({
			safes: safeIds,
			currency,
			walletAddress,
			trusted
		}, { forceRefetch: true });
		const queryAction = dispatch(queryThunk);
		try {
			return await queryAction.unwrap();
		} finally {
			queryAction.unsubscribe();
		}
	}
	async processQueuedItems() {
		this.fetchTimeout && clearTimeout(this.fetchTimeout);
		this.fetchTimeout = null;
		// Take ALL items from the queue - the store handles chunking internally
		const itemsToProcess = this.requestQueue;
		this.requestQueue = [];
		if (itemsToProcess.length === 0) {
			return;
		}
		// One request per trusted value: it is a query param of the whole batch
		const batches = [true, false].map((trusted) => itemsToProcess.filter((item) => item.trusted === trusted)).filter((batch) => batch.length > 0);
		await Promise.all(batches.map((batch) => this.processBatch(batch)));
	}
	async processBatch(items) {
		const { walletAddress, currency, trusted, dispatch } = items[0];
		try {
			const overviews = await this.fetchSafeOverviews({
				safeIds: items.map((item) => makeSafeTag(item.chainId, item.safeAddress)),
				currency,
				walletAddress,
				trusted,
				dispatch
			});
			items.forEach((item) => {
				const overview = overviews.find((entry) => entry != null && sameAddress(entry.address?.value, item.safeAddress) && entry.chainId === item.chainId);
				item.callback({ data: overview });
			});
		} catch {
			items.forEach((item) => item.callback({ error: "Could not fetch Safe overview" }));
		}
	}
	enqueueRequest(item) {
		this.requestQueue.push(item);
		// Use timer-based batching only - the store handles chunking internally
		if (this.fetchTimeout === null) {
			this.fetchTimeout = setTimeout(() => {
				this.processQueuedItems();
			}, SAFE_OVERVIEWS_BATCH_WINDOW_MS);
		}
	}
	async getOverview(item) {
		return new Promise((resolve, reject) => {
			this.enqueueRequest({
				...item,
				callback: (result) => {
					if ("data" in result) {
						resolve(result.data);
					} else {
						reject(result.error);
					}
				}
			});
		});
	}
}
const batchedFetcher = new SafeOverviewFetcher();
export const safeOverviewEndpoints = (builder) => ({
	getSafeOverview: builder.query({
		providesTags: (result) => result ? [{
			type: "SafeOverviews",
			id: makeSafeOverviewTag(result.chainId, result.address.value)
		}] : [{ type: "SafeOverviews" }],
		async queryFn({ safeAddress, walletAddress, chainId }, { getState, dispatch }) {
			const currency = selectCurrency(getState());
			const dispatchFn = (action) => dispatch(action);
			if (!safeAddress) {
				return { data: null };
			}
			await waitForLoadingChains({
				dispatch,
				getState
			});
			const state = getState();
			try {
				const safeOverview = await batchedFetcher.getOverview({
					chainId,
					currency,
					trusted: getOverviewTrusted(state, chainId),
					walletAddress,
					safeAddress,
					dispatch: dispatchFn
				});
				return { data: safeOverview ?? null };
			} catch (error) {
				return { error: {
					status: "CUSTOM_ERROR",
					error: asError(error).message
				} };
			}
		}
	}),
	getMultipleSafeOverviews: builder.query({
		// Normalize the cache key so every subscriber with the same set of safes shares ONE entry,
		// independent of safe-item field values (isReadOnly, name, …) and array order. The default
		// serializer stringifies the whole args object — including those volatile fields — which would
		// otherwise create duplicate fetches and a feedback loop once ownership is derived here.
		// RTK re-pipes a non-string return through the default serializer, so returning an object is safe.
		serializeQueryArgs: ({ queryArgs }) => ({
			...queryArgs,
			safes: [...queryArgs.safes].map((safe) => ({
				chainId: safe.chainId,
				address: safe.address
			})).sort((a, b) => `${a.chainId}:${a.address}`.localeCompare(`${b.chainId}:${b.address}`))
		}),
		providesTags: (result) => result && result.length > 0 ? result.map((overview) => ({
			type: "SafeOverviews",
			id: makeSafeOverviewTag(overview.chainId, overview.address.value)
		})) : [{ type: "SafeOverviews" }],
		async queryFn(params, { getState, dispatch }) {
			const { safes, walletAddress, currency } = params;
			const dispatchFn = (action) => dispatch(action);
			if (safes.length === 0) {
				return { data: [] };
			}
			await waitForLoadingChains({
				dispatch,
				getState
			});
			const state = getState();
			try {
				const promisedSafeOverviews = safes.map((safe) => batchedFetcher.getOverview({
					chainId: safe.chainId,
					safeAddress: safe.address,
					currency,
					trusted: getOverviewTrusted(state, safe.chainId),
					walletAddress,
					dispatch: dispatchFn
				}));
				// Use Promise.allSettled to preserve successful results when some safes fail
				const results = await Promise.allSettled(promisedSafeOverviews);
				const safeOverviews = results.filter((result) => result.status === "fulfilled").map((result) => result.value).filter((overview) => overview !== undefined);
				return { data: safeOverviews };
			} catch (error) {
				return { error: {
					status: "CUSTOM_ERROR",
					error: asError(error).message
				} };
			}
		}
	})
});
