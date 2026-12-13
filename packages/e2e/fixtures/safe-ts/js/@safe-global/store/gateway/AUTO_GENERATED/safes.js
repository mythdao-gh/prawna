import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["safes"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({
		safesGetSafeV1: build.query({
			query: (queryArg) => ({ url: `/v1/chains/${queryArg.chainId}/safes/${queryArg.safeAddress}` }),
			providesTags: ["safes"]
		}),
		safesGetNoncesV1: build.query({
			query: (queryArg) => ({ url: `/v1/chains/${queryArg.chainId}/safes/${queryArg.safeAddress}/nonces` }),
			providesTags: ["safes"]
		}),
		safesGetSafeOverviewV1: build.query({
			query: (queryArg) => ({
				url: `/v1/safes`,
				params: {
					currency: queryArg.currency,
					safes: queryArg.safes,
					trusted: queryArg.trusted,
					exclude_spam: queryArg.excludeSpam,
					wallet_address: queryArg.walletAddress
				}
			}),
			providesTags: ["safes"]
		}),
		safesGetSafeOverviewV2: build.query({
			query: (queryArg) => ({
				url: `/v2/safes`,
				params: {
					currency: queryArg.currency,
					safes: queryArg.safes,
					wallet_address: queryArg.walletAddress,
					trusted: queryArg.trusted
				}
			}),
			providesTags: ["safes"]
		})
	}),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { useSafesGetSafeV1Query, useLazySafesGetSafeV1Query, useSafesGetNoncesV1Query, useLazySafesGetNoncesV1Query, useSafesGetSafeOverviewV1Query, useLazySafesGetSafeOverviewV1Query, useSafesGetSafeOverviewV2Query, useLazySafesGetSafeOverviewV2Query } = injectedRtkApi;
