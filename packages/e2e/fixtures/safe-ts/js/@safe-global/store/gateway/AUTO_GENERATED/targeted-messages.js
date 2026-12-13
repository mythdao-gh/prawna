import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["targeted-messaging"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({
		targetedMessagingGetTargetedSafeV1: build.query({
			query: (queryArg) => ({ url: `/v1/targeted-messaging/outreaches/${queryArg.outreachId}/chains/${queryArg.chainId}/safes/${queryArg.safeAddress}` }),
			providesTags: ["targeted-messaging"]
		}),
		targetedMessagingGetSubmissionV1: build.query({
			query: (queryArg) => ({ url: `/v1/targeted-messaging/outreaches/${queryArg.outreachId}/chains/${queryArg.chainId}/safes/${queryArg.safeAddress}/signers/${queryArg.signerAddress}/submissions` }),
			providesTags: ["targeted-messaging"]
		}),
		targetedMessagingCreateSubmissionV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/targeted-messaging/outreaches/${queryArg.outreachId}/chains/${queryArg.chainId}/safes/${queryArg.safeAddress}/signers/${queryArg.signerAddress}/submissions`,
				method: "POST",
				body: queryArg.createSubmissionDto
			}),
			invalidatesTags: ["targeted-messaging"]
		})
	}),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { useTargetedMessagingGetTargetedSafeV1Query, useLazyTargetedMessagingGetTargetedSafeV1Query, useTargetedMessagingGetSubmissionV1Query, useLazyTargetedMessagingGetSubmissionV1Query, useTargetedMessagingCreateSubmissionV1Mutation } = injectedRtkApi;
