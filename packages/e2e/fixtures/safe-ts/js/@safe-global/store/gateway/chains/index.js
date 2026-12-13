import { createEntityAdapter } from "../../../../stubs/@reduxjs__toolkit.js";
import { retry } from "../../../../stubs/@reduxjs__toolkit__query.js";
import { cgwClient, dynamicBaseQuery } from "../cgwClient.js";
export const chainsAdapter = createEntityAdapter({ selectId: (chain) => chain.chainId });
export const initialState = chainsAdapter.getInitialState();
const retryingBaseQuery = retry(dynamicBaseQuery, {
	maxRetries: 5,
	backoff: async (attempt) => {
		const base = 3e3 * Math.pow(2, attempt);
		const jitter = Math.random() * base * .5;
		await new Promise((resolve) => setTimeout(resolve, base + jitter));
	}
});
const getChainsConfigs = async (api, url, serviceKey, args = {
	url,
	params: {
		...serviceKey ? { serviceKey } : {},
		cursor: "limit=50&offset=0"
	}
}, results = []) => {
	const response = await retryingBaseQuery(args, api, {});
	if (response.error) {
		return { error: response.error };
	}
	const data = response.data;
	if (!Array.isArray(data?.results)) {
		return { error: {
			status: "CUSTOM_ERROR",
			error: "Invalid response: missing results array"
		} };
	}
	const nextResults = [...results, ...data.results];
	if (data.next) {
		const { pathname, search } = new URL(data.next);
		const nextUrl = pathname + search;
		return getChainsConfigs(api, url, serviceKey, nextUrl, nextResults);
	}
	// A successful but empty response would otherwise wipe the cached chains via setAll. Treat it as
	// an error so RTK Query retains the last successful data instead of overwriting it with nothing.
	if (nextResults.length === 0) {
		return { error: {
			status: "CUSTOM_ERROR",
			error: "Empty chains result"
		} };
	}
	return { data: chainsAdapter.setAll(initialState, nextResults) };
};
export const apiSliceWithChainsConfig = cgwClient.injectEndpoints({
	endpoints: (builder) => ({
		getChainsConfig: builder.query({ queryFn: async (_arg, api) => {
			return getChainsConfigs(api, "/v1/chains", undefined);
		} }),
		getChainsConfigV2: builder.query({ queryFn: async (serviceKey, api) => {
			if (!serviceKey) {
				return { error: {
					status: "CUSTOM_ERROR",
					error: "serviceKey is required"
				} };
			}
			return getChainsConfigs(api, "/v2/chains", serviceKey);
		} })
	}),
	overrideExisting: true
});
export const { useGetChainsConfigQuery, useGetChainsConfigV2Query } = apiSliceWithChainsConfig;
