import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["transactions"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({
		transactionsGetTransactionByIdV1: build.query({
			query: (queryArg) => ({ url: `/v1/chains/${queryArg.chainId}/transactions/${queryArg.id}` }),
			providesTags: ["transactions"]
		}),
		transactionsGetMultisigTransactionsV1: build.query({
			query: (queryArg) => ({
				url: `/v1/chains/${queryArg.chainId}/safes/${queryArg.safeAddress}/multisig-transactions`,
				params: {
					cursor: queryArg.cursor,
					execution_date__gte: queryArg.executionDateGte,
					execution_date__lte: queryArg.executionDateLte,
					to: queryArg.to,
					value: queryArg.value,
					nonce: queryArg.nonce,
					executed: queryArg.executed
				}
			}),
			providesTags: ["transactions"]
		}),
		transactionsDeleteTransactionV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/chains/${queryArg.chainId}/transactions/${queryArg.safeTxHash}`,
				method: "DELETE",
				body: queryArg.deleteTransactionDto
			}),
			invalidatesTags: ["transactions"]
		}),
		transactionsGetModuleTransactionsV1: build.query({
			query: (queryArg) => ({
				url: `/v1/chains/${queryArg.chainId}/safes/${queryArg.safeAddress}/module-transactions`,
				params: {
					cursor: queryArg.cursor,
					to: queryArg.to,
					module: queryArg["module"],
					transaction_hash: queryArg.transactionHash
				}
			}),
			providesTags: ["transactions"]
		}),
		transactionsAddConfirmationV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/chains/${queryArg.chainId}/transactions/${queryArg.safeTxHash}/confirmations`,
				method: "POST",
				body: queryArg.addConfirmationDto
			}),
			invalidatesTags: ["transactions"]
		}),
		transactionsGetIncomingTransfersV1: build.query({
			query: (queryArg) => ({
				url: `/v1/chains/${queryArg.chainId}/safes/${queryArg.safeAddress}/incoming-transfers`,
				params: {
					cursor: queryArg.cursor,
					trusted: queryArg.trusted,
					execution_date__gte: queryArg.executionDateGte,
					execution_date__lte: queryArg.executionDateLte,
					to: queryArg.to,
					value: queryArg.value,
					token_address: queryArg.tokenAddress
				}
			}),
			providesTags: ["transactions"]
		}),
		transactionsGetOutgoingTransfersV1: build.query({
			query: (queryArg) => ({
				url: `/v1/chains/${queryArg.chainId}/safes/${queryArg.safeAddress}/outgoing-transfers`,
				params: {
					cursor: queryArg.cursor,
					trusted: queryArg.trusted,
					execution_date__gte: queryArg.executionDateGte,
					execution_date__lte: queryArg.executionDateLte,
					to: queryArg.to,
					token_address: queryArg.tokenAddress
				}
			}),
			providesTags: ["transactions"]
		}),
		transactionsPreviewTransactionV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/chains/${queryArg.chainId}/transactions/${queryArg.safeAddress}/preview`,
				method: "POST",
				body: queryArg.previewTransactionDto
			}),
			invalidatesTags: ["transactions"]
		}),
		transactionsGetTransactionQueueV1: build.query({
			query: (queryArg) => ({
				url: `/v1/chains/${queryArg.chainId}/safes/${queryArg.safeAddress}/transactions/queued`,
				params: {
					cursor: queryArg.cursor,
					trusted: queryArg.trusted
				}
			}),
			providesTags: ["transactions"]
		}),
		transactionsGetTransactionsHistoryV1: build.query({
			query: (queryArg) => ({
				url: `/v1/chains/${queryArg.chainId}/safes/${queryArg.safeAddress}/transactions/history`,
				params: {
					cursor: queryArg.cursor,
					timezone_offset: queryArg.timezoneOffset,
					trusted: queryArg.trusted,
					imitation: queryArg.imitation,
					timezone: queryArg.timezone
				}
			}),
			providesTags: ["transactions"]
		}),
		transactionsProposeTransactionV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/chains/${queryArg.chainId}/transactions/${queryArg.safeAddress}/propose`,
				method: "POST",
				body: queryArg.proposeTransactionDto
			}),
			invalidatesTags: ["transactions"]
		}),
		transactionsGetCreationTransactionV1: build.query({
			query: (queryArg) => ({ url: `/v1/chains/${queryArg.chainId}/safes/${queryArg.safeAddress}/transactions/creation` }),
			providesTags: ["transactions"]
		})
	}),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { useTransactionsGetTransactionByIdV1Query, useLazyTransactionsGetTransactionByIdV1Query, useTransactionsGetMultisigTransactionsV1Query, useLazyTransactionsGetMultisigTransactionsV1Query, useTransactionsDeleteTransactionV1Mutation, useTransactionsGetModuleTransactionsV1Query, useLazyTransactionsGetModuleTransactionsV1Query, useTransactionsAddConfirmationV1Mutation, useTransactionsGetIncomingTransfersV1Query, useLazyTransactionsGetIncomingTransfersV1Query, useTransactionsGetOutgoingTransfersV1Query, useLazyTransactionsGetOutgoingTransfersV1Query, useTransactionsPreviewTransactionV1Mutation, useTransactionsGetTransactionQueueV1Query, useLazyTransactionsGetTransactionQueueV1Query, useTransactionsGetTransactionsHistoryV1Query, useLazyTransactionsGetTransactionsHistoryV1Query, useTransactionsProposeTransactionV1Mutation, useTransactionsGetCreationTransactionV1Query, useLazyTransactionsGetCreationTransactionV1Query } = injectedRtkApi;
