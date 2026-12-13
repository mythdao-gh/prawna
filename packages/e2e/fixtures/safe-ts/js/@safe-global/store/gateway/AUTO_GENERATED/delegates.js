import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["delegates"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({
		delegatesGetDelegatesV1: build.query({
			query: (queryArg) => ({
				url: `/v1/chains/${queryArg.chainId}/delegates`,
				params: {
					cursor: queryArg.cursor,
					label: queryArg.label,
					delegator: queryArg.delegator,
					delegate: queryArg.delegate,
					safe: queryArg.safe
				}
			}),
			providesTags: ["delegates"]
		}),
		delegatesPostDelegateV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/chains/${queryArg.chainId}/delegates`,
				method: "POST",
				body: queryArg.createDelegateDto
			}),
			invalidatesTags: ["delegates"]
		}),
		delegatesDeleteDelegateV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/chains/${queryArg.chainId}/delegates/${queryArg.delegateAddress}`,
				method: "DELETE",
				body: queryArg.deleteDelegateDto
			}),
			invalidatesTags: ["delegates"]
		}),
		delegatesGetDelegatesV2: build.query({
			query: (queryArg) => ({
				url: `/v2/chains/${queryArg.chainId}/delegates`,
				params: {
					cursor: queryArg.cursor,
					label: queryArg.label,
					delegator: queryArg.delegator,
					delegate: queryArg.delegate,
					safe: queryArg.safe
				}
			}),
			providesTags: ["delegates"]
		}),
		delegatesPostDelegateV2: build.mutation({
			query: (queryArg) => ({
				url: `/v2/chains/${queryArg.chainId}/delegates`,
				method: "POST",
				body: queryArg.createDelegateDto
			}),
			invalidatesTags: ["delegates"]
		}),
		delegatesDeleteDelegateV2: build.mutation({
			query: (queryArg) => ({
				url: `/v2/chains/${queryArg.chainId}/delegates/${queryArg.delegateAddress}`,
				method: "DELETE",
				body: queryArg.deleteDelegateV2Dto
			}),
			invalidatesTags: ["delegates"]
		}),
		delegatesGetDelegatesV3: build.query({
			query: (queryArg) => ({
				url: `/v3/chains/${queryArg.chainId}/delegates`,
				params: {
					cursor: queryArg.cursor,
					label: queryArg.label,
					delegator: queryArg.delegator,
					delegate: queryArg.delegate,
					safe: queryArg.safe
				}
			}),
			providesTags: ["delegates"]
		}),
		delegatesPostDelegateV3: build.mutation({
			query: (queryArg) => ({
				url: `/v3/chains/${queryArg.chainId}/delegates`,
				method: "POST",
				body: queryArg.createDelegateDto
			}),
			invalidatesTags: ["delegates"]
		}),
		delegatesUpdateDelegateV3: build.mutation({
			query: (queryArg) => ({
				url: `/v3/chains/${queryArg.chainId}/delegates`,
				method: "PATCH",
				body: queryArg.updateDelegateV3Dto
			}),
			invalidatesTags: ["delegates"]
		}),
		delegatesDeleteDelegateV3: build.mutation({
			query: (queryArg) => ({
				url: `/v3/chains/${queryArg.chainId}/delegates/${queryArg.delegateAddress}`,
				method: "DELETE",
				body: queryArg.deleteDelegateV3Dto
			}),
			invalidatesTags: ["delegates"]
		})
	}),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { useDelegatesGetDelegatesV1Query, useLazyDelegatesGetDelegatesV1Query, useDelegatesPostDelegateV1Mutation, useDelegatesDeleteDelegateV1Mutation, useDelegatesGetDelegatesV2Query, useLazyDelegatesGetDelegatesV2Query, useDelegatesPostDelegateV2Mutation, useDelegatesDeleteDelegateV2Mutation, useDelegatesGetDelegatesV3Query, useLazyDelegatesGetDelegatesV3Query, useDelegatesPostDelegateV3Mutation, useDelegatesUpdateDelegateV3Mutation, useDelegatesDeleteDelegateV3Mutation } = injectedRtkApi;
