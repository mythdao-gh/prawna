import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["tokens"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({
		tokensGetTokenV1: build.query({
			query: (queryArg) => ({ url: `/v1/chains/${queryArg.chainId}/tokens/${queryArg.address}` }),
			providesTags: ["tokens"]
		}),
		tokensGetTokensV1: build.query({
			query: (queryArg) => ({
				url: `/v1/chains/${queryArg.chainId}/tokens`,
				params: { addresses: queryArg.addresses }
			}),
			providesTags: ["tokens"]
		})
	}),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { useTokensGetTokenV1Query, useLazyTokensGetTokenV1Query, useTokensGetTokensV1Query, useLazyTokensGetTokensV1Query } = injectedRtkApi;
