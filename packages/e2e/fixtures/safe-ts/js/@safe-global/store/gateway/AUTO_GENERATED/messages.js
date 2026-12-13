import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["messages"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({
		messagesGetMessageByHashV1: build.query({
			query: (queryArg) => ({ url: `/v1/chains/${queryArg.chainId}/messages/${queryArg.messageHash}` }),
			providesTags: ["messages"]
		}),
		messagesGetMessagesBySafeV1: build.query({
			query: (queryArg) => ({
				url: `/v1/chains/${queryArg.chainId}/safes/${queryArg.safeAddress}/messages`,
				params: { cursor: queryArg.cursor }
			}),
			providesTags: ["messages"]
		}),
		messagesCreateMessageV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/chains/${queryArg.chainId}/safes/${queryArg.safeAddress}/messages`,
				method: "POST",
				body: queryArg.createMessageDto
			}),
			invalidatesTags: ["messages"]
		}),
		messagesUpdateMessageSignatureV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/chains/${queryArg.chainId}/messages/${queryArg.messageHash}/signatures`,
				method: "POST",
				body: queryArg.updateMessageSignatureDto
			}),
			invalidatesTags: ["messages"]
		})
	}),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { useMessagesGetMessageByHashV1Query, useLazyMessagesGetMessageByHashV1Query, useMessagesGetMessagesBySafeV1Query, useLazyMessagesGetMessagesBySafeV1Query, useMessagesCreateMessageV1Mutation, useMessagesUpdateMessageSignatureV1Mutation } = injectedRtkApi;
