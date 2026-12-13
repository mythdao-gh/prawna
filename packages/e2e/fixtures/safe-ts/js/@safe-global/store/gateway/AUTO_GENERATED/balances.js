import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["balances"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({
		balancesGetBalancesV1: build.query({
			query: (queryArg) => ({
				url: `/v1/chains/${queryArg.chainId}/safes/${queryArg.safeAddress}/balances/${queryArg.fiatCode}`,
				params: {
					trusted: queryArg.trusted,
					exclude_spam: queryArg.excludeSpam
				}
			}),
			providesTags: ["balances"]
		}),
		balancesGetSupportedFiatCodesV1: build.query({
			query: () => ({ url: `/v1/balances/supported-fiat-codes` }),
			providesTags: ["balances"]
		})
	}),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { useBalancesGetBalancesV1Query, useLazyBalancesGetBalancesV1Query, useBalancesGetSupportedFiatCodesV1Query, useLazyBalancesGetSupportedFiatCodesV1Query } = injectedRtkApi;
