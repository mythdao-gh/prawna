import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["relay"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({
		spaceRelayRelayV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/chains/${queryArg.chainId}/relay`,
				method: "POST",
				body: queryArg.spaceRelayDto
			}),
			invalidatesTags: ["relay"]
		}),
		relayRelayV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/chains/${queryArg.chainId}/relay`,
				method: "POST",
				body: queryArg.relayDto
			}),
			invalidatesTags: ["relay"]
		}),
		relayGetTaskStatusV1: build.query({
			query: (queryArg) => ({ url: `/v1/chains/${queryArg.chainId}/relay/status/${queryArg.taskId}` }),
			providesTags: ["relay"]
		}),
		relayGetRelaysRemainingV1: build.query({
			query: (queryArg) => ({
				url: `/v1/chains/${queryArg.chainId}/relay/${queryArg.safeAddress}`,
				params: { safeTxHash: queryArg.safeTxHash }
			}),
			providesTags: ["relay"]
		})
	}),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { useSpaceRelayRelayV1Mutation, useRelayRelayV1Mutation, useRelayGetTaskStatusV1Query, useLazyRelayGetTaskStatusV1Query, useRelayGetRelaysRemainingV1Query, useLazyRelayGetRelaysRemainingV1Query } = injectedRtkApi;
