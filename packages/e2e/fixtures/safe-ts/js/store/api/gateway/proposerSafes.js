import { cgwApi as delegatesApi } from "../../../@safe-global/store/gateway/AUTO_GENERATED/delegates.js";
import { FEATURES, hasFeature } from "../../../@safe-global/utils/utils/chains.js";
/** Cursor-paged: follow `next`, but bound it. The page size is pinned so the bound is a known one. */
export const MAX_DELEGATE_PAGES = 5;
export const DELEGATE_PAGE_CURSOR = "limit=100&offset=0";
const isQueueServiceChain = (chain) => hasFeature(chain, FEATURES.QUEUE_SERVICE);
/** `next` arrives as a full URL; the generated endpoint takes only the cursor param. */
const getNextCursor = (next) => {
	if (!next) return undefined;
	try {
		return new URL(next).searchParams.get("cursor") ?? undefined;
	} catch {
		return undefined;
	}
};
const fetchDelegatePage = async (chain, args, dispatch) => {
	const endpoint = isQueueServiceChain(chain) ? delegatesApi.endpoints.delegatesGetDelegatesV3 : delegatesApi.endpoints.delegatesGetDelegatesV2;
	// forceRefetch, as in safeOverviews.ts: unsubscribed below, this entry would otherwise replay stale pages.
	const queryAction = dispatch(endpoint.initiate({
		chainId: chain.chainId,
		...args
	}, { forceRefetch: true }));
	try {
		return await queryAction.unwrap();
	} finally {
		queryAction.unsubscribe();
	}
};
const fetchProposerSafesOnChain = async (chain, delegate, dispatch) => {
	const safes = [];
	let cursor = DELEGATE_PAGE_CURSOR;
	for (let page = 0; page < MAX_DELEGATE_PAGES; page++) {
		const result = await fetchDelegatePage(chain, {
			delegate,
			cursor
		}, dispatch);
		safes.push(...result.results.map((delegateEntry) => delegateEntry.safe).filter((safe) => !!safe));
		cursor = getNextCursor(result.next);
		if (!cursor) break;
	}
	return safes;
};
/**
* The Safes this wallet is a proposer on — a delegate, in gateway terms — across every chain a Space
* uses. Not Safes it proposed. The fan-out lives in one endpoint because a hook cannot be called per
* chain when the chain count is dynamic.
*
* Invalidating the generated `delegates` tag does not re-run this wrapper — use `refetch()`.
*/
export const proposerSafesEndpoints = (builder) => ({ getProposerSafes: builder.query({
	// One cache entry per set of chains, independent of array order.
	serializeQueryArgs: ({ queryArgs: { chains, delegate } }) => ({
		delegate,
		chainIds: chains.map(({ chainId }) => chainId).sort(),
		queueServiceChainIds: chains.filter(isQueueServiceChain).map(({ chainId }) => chainId).sort()
	}),
	async queryFn({ chains, delegate }, { dispatch }) {
		if (!delegate || chains.length === 0) {
			return { data: {} };
		}
		const dispatchFn = (action) => dispatch(action);
		const results = await Promise.allSettled(chains.map((chain) => fetchProposerSafesOnChain(chain, delegate, dispatchFn)));
		// Proposer status only ever ADDS accounts, so a failed chain under-reports quietly rather than
		// taking the signer-eligible Safes down with it.
		const data = {};
		results.forEach((result, index) => {
			if (result.status === "fulfilled") data[chains[index].chainId] = result.value;
		});
		return { data };
	}
}) });
