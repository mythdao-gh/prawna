import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["chains"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({
		chainsGetChainsV1: build.query({
			query: (queryArg) => ({
				url: `/v1/chains`,
				params: { cursor: queryArg.cursor }
			}),
			providesTags: ["chains"]
		}),
		chainsGetChainV1: build.query({
			query: (queryArg) => ({ url: `/v1/chains/${queryArg.chainId}` }),
			providesTags: ["chains"]
		}),
		chainsGetAboutChainV1: build.query({
			query: (queryArg) => ({ url: `/v1/chains/${queryArg.chainId}/about` }),
			providesTags: ["chains"]
		}),
		chainsGetBackboneV1: build.query({
			query: (queryArg) => ({ url: `/v1/chains/${queryArg.chainId}/about/backbone` }),
			providesTags: ["chains"]
		}),
		chainsGetMasterCopiesV1: build.query({
			query: (queryArg) => ({ url: `/v1/chains/${queryArg.chainId}/about/master-copies` }),
			providesTags: ["chains"]
		}),
		chainsGetIndexingStatusV1: build.query({
			query: (queryArg) => ({ url: `/v1/chains/${queryArg.chainId}/about/indexing` }),
			providesTags: ["chains"]
		}),
		chainsGetGasPriceV1: build.query({
			query: (queryArg) => ({ url: `/v1/chains/${queryArg.chainId}/gas-price` }),
			providesTags: ["chains"]
		}),
		chainsGetChainsV2: build.query({
			query: (queryArg) => ({
				url: `/v2/chains`,
				params: {
					serviceKey: queryArg.serviceKey,
					cursor: queryArg.cursor
				}
			}),
			providesTags: ["chains"]
		}),
		chainsGetChainV2: build.query({
			query: (queryArg) => ({
				url: `/v2/chains/${queryArg.chainId}`,
				params: { serviceKey: queryArg.serviceKey }
			}),
			providesTags: ["chains"]
		})
	}),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { useChainsGetChainsV1Query, useLazyChainsGetChainsV1Query, useChainsGetChainV1Query, useLazyChainsGetChainV1Query, useChainsGetAboutChainV1Query, useLazyChainsGetAboutChainV1Query, useChainsGetBackboneV1Query, useLazyChainsGetBackboneV1Query, useChainsGetMasterCopiesV1Query, useLazyChainsGetMasterCopiesV1Query, useChainsGetIndexingStatusV1Query, useLazyChainsGetIndexingStatusV1Query, useChainsGetGasPriceV1Query, useLazyChainsGetGasPriceV1Query, useChainsGetChainsV2Query, useLazyChainsGetChainsV2Query, useChainsGetChainV2Query, useLazyChainsGetChainV2Query } = injectedRtkApi;
