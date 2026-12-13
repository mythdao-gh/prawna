import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["spaces", "transactions"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({
		addressBooksGetAddressBookItemsV1: build.query({
			query: (queryArg) => ({ url: `/v1/spaces/${queryArg.spaceId}/address-book` }),
			providesTags: ["spaces"]
		}),
		addressBooksUpsertAddressBookItemsV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/address-book`,
				method: "PUT",
				body: queryArg.upsertAddressBookItemsDto
			}),
			invalidatesTags: ["spaces"]
		}),
		addressBooksSetContactTagsV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/address-book/tags`,
				method: "PUT",
				body: queryArg.setContactTagsDto
			}),
			invalidatesTags: ["spaces"]
		}),
		addressBooksCreateTagV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/address-book/tags`,
				method: "POST",
				body: queryArg.createTagDto
			}),
			invalidatesTags: ["spaces"]
		}),
		addressBooksRenameTagV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/address-book/tags/${queryArg.tagId}`,
				method: "PATCH",
				body: queryArg.renameTagDto
			}),
			invalidatesTags: ["spaces"]
		}),
		addressBooksDeleteTagV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/address-book/tags/${queryArg.tagId}`,
				method: "DELETE"
			}),
			invalidatesTags: ["spaces"]
		}),
		addressBooksDeleteByAddressV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/address-book/${queryArg.address}`,
				method: "DELETE"
			}),
			invalidatesTags: ["spaces"]
		}),
		addressBookRequestsGetPendingRequestsV1: build.query({
			query: (queryArg) => ({ url: `/v1/spaces/${queryArg.spaceId}/address-book/requests` }),
			providesTags: ["spaces"]
		}),
		addressBookRequestsCreateRequestV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/address-book/requests`,
				method: "POST",
				body: queryArg.createAddressBookRequestDto
			}),
			invalidatesTags: ["spaces"]
		}),
		addressBookRequestsApproveRequestV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/address-book/requests/${queryArg.requestId}/approve`,
				method: "PUT"
			}),
			invalidatesTags: ["spaces"]
		}),
		addressBookRequestsRejectRequestV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/address-book/requests/${queryArg.requestId}/reject`,
				method: "PUT"
			}),
			invalidatesTags: ["spaces"]
		}),
		spacesCreateV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces`,
				method: "POST",
				body: queryArg.createSpaceDto
			}),
			invalidatesTags: ["spaces"]
		}),
		spacesGetV1: build.query({
			query: () => ({ url: `/v1/spaces` }),
			providesTags: ["spaces"]
		}),
		spacesCreateSetupV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/setup`,
				method: "POST",
				body: queryArg.createSpaceSetupDto
			}),
			invalidatesTags: ["spaces"]
		}),
		spacesGetSetupV1: build.query({
			query: (queryArg) => ({ url: `/v1/spaces/${queryArg.id}/setup` }),
			providesTags: ["spaces"]
		}),
		spacesUpdateSetupV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.id}/setup`,
				method: "PUT",
				body: queryArg.createSpaceSetupDto
			}),
			invalidatesTags: ["spaces"]
		}),
		spacesGetOneV1: build.query({
			query: (queryArg) => ({ url: `/v1/spaces/${queryArg.id}` }),
			providesTags: ["spaces"]
		}),
		spacesUpdateV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.id}`,
				method: "PATCH",
				body: queryArg.updateSpaceDto
			}),
			invalidatesTags: ["spaces"]
		}),
		spacesDeleteV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.id}`,
				method: "DELETE"
			}),
			invalidatesTags: ["spaces"]
		}),
		spaceAuditGetAuditLogV1: build.query({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/audit-log`,
				params: {
					cursor: queryArg.cursor,
					event_type: queryArg.eventType,
					actor_user_id: queryArg.actorUserId,
					created_at__gte: queryArg.createdAtGte,
					created_at__lte: queryArg.createdAtLte,
					sort_direction: queryArg.sortDirection
				}
			}),
			providesTags: ["spaces"]
		}),
		spaceAuditGetAuditLogActorsV1: build.query({
			query: (queryArg) => ({ url: `/v1/spaces/${queryArg.spaceId}/audit-log/actors` }),
			providesTags: ["spaces"]
		}),
		spaceSafesCreateV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/safes`,
				method: "POST",
				body: queryArg.createSpaceSafesDto
			}),
			invalidatesTags: ["spaces"]
		}),
		spaceSafesGetV1: build.query({
			query: (queryArg) => ({ url: `/v1/spaces/${queryArg.spaceId}/safes` }),
			providesTags: ["spaces"]
		}),
		spaceSafesDeleteV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/safes`,
				method: "DELETE",
				body: queryArg.deleteSpaceSafesDto
			}),
			invalidatesTags: ["spaces"]
		}),
		spaceSafesGetAllV1: build.query({
			query: () => ({ url: `/v1/spaces/safes` }),
			providesTags: ["spaces"]
		}),
		membersInviteUserV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/members/invite`,
				method: "POST",
				body: queryArg.inviteUsersDto
			}),
			invalidatesTags: ["spaces"]
		}),
		membersAcceptInviteV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/members/accept`,
				method: "POST",
				body: queryArg.acceptInviteDto
			}),
			invalidatesTags: ["spaces"]
		}),
		membersDeclineInviteV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/members/decline`,
				method: "POST"
			}),
			invalidatesTags: ["spaces"]
		}),
		membersRenewInviteV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/members/${queryArg.userId}/invite/renew`,
				method: "POST"
			}),
			invalidatesTags: ["spaces"]
		}),
		membersGetUsersV1: build.query({
			query: (queryArg) => ({ url: `/v1/spaces/${queryArg.spaceId}/members` }),
			providesTags: ["spaces"]
		}),
		membersSelfRemoveV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/members`,
				method: "DELETE"
			}),
			invalidatesTags: ["spaces"]
		}),
		membersGetMembershipV1: build.query({
			query: (queryArg) => ({ url: `/v1/spaces/${queryArg.spaceId}/membership` }),
			providesTags: ["spaces"]
		}),
		membersUpdateRoleV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/members/${queryArg.userId}/role`,
				method: "PATCH",
				body: queryArg.updateRoleDto
			}),
			invalidatesTags: ["spaces"]
		}),
		membersUpdateAliasV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/members/alias`,
				method: "PATCH",
				body: queryArg.updateMemberAliasDto
			}),
			invalidatesTags: ["spaces"]
		}),
		membersRemoveUserV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/members/${queryArg.userId}`,
				method: "DELETE"
			}),
			invalidatesTags: ["spaces"]
		}),
		spaceCounterfactualSafesGetV1: build.query({
			query: (queryArg) => ({ url: `/v1/spaces/${queryArg.spaceId}/counterfactual-safes` }),
			providesTags: ["spaces"]
		}),
		spaceTransactionsGetTransactionQueueV1: build.query({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/transactions/queued`,
				params: {
					status: queryArg.status,
					safes: queryArg.safes,
					chainIds: queryArg.chainIds,
					signers: queryArg.signers,
					conflicting: queryArg.conflicting,
					stale: queryArg.stale,
					search: queryArg.search,
					limit: queryArg.limit
				}
			}),
			providesTags: ["transactions"]
		}),
		spaceTransactionsProposeTransactionV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/transactions/${queryArg.chainId}/${queryArg.safeAddress}/propose`,
				method: "POST",
				body: queryArg.spaceProposeTransactionDto
			}),
			invalidatesTags: ["transactions"]
		}),
		spaceTransactionsGetNotesV1: build.query({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/transactions/notes`,
				params: {
					chainId: queryArg.chainId,
					safeTxHashes: queryArg.safeTxHashes
				}
			}),
			providesTags: ["transactions"]
		}),
		spaceTransactionsDeleteNoteV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/transactions/notes/${queryArg.chainId}/${queryArg.safeTxHash}`,
				method: "DELETE"
			}),
			invalidatesTags: ["transactions"]
		}),
		policiesCreateConfigurationRequestV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/chains/${queryArg.chainId}/safes/${queryArg.safeAddress}/policies/requests`,
				method: "POST",
				body: queryArg.createPolicyConfigurationRequestDto
			}),
			invalidatesTags: ["spaces"]
		}),
		policiesDeleteConfigurationRequestV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/chains/${queryArg.chainId}/safes/${queryArg.safeAddress}/policies/requests/${queryArg.root}`,
				method: "DELETE"
			}),
			invalidatesTags: ["spaces"]
		}),
		spacePoliciesGetActivePoliciesV1: build.query({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/policies/active`,
				params: {
					types: queryArg.types,
					safes: queryArg.safes
				}
			}),
			providesTags: ["spaces"]
		}),
		spacePoliciesGetPendingPoliciesV1: build.query({
			query: (queryArg) => ({
				url: `/v1/spaces/${queryArg.spaceId}/policies/pending`,
				params: {
					types: queryArg.types,
					safes: queryArg.safes,
					include_guard_installation: queryArg.includeGuardInstallation
				}
			}),
			providesTags: ["spaces"]
		})
	}),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { useAddressBooksGetAddressBookItemsV1Query, useLazyAddressBooksGetAddressBookItemsV1Query, useAddressBooksUpsertAddressBookItemsV1Mutation, useAddressBooksSetContactTagsV1Mutation, useAddressBooksCreateTagV1Mutation, useAddressBooksRenameTagV1Mutation, useAddressBooksDeleteTagV1Mutation, useAddressBooksDeleteByAddressV1Mutation, useAddressBookRequestsGetPendingRequestsV1Query, useLazyAddressBookRequestsGetPendingRequestsV1Query, useAddressBookRequestsCreateRequestV1Mutation, useAddressBookRequestsApproveRequestV1Mutation, useAddressBookRequestsRejectRequestV1Mutation, useSpacesCreateV1Mutation, useSpacesGetV1Query, useLazySpacesGetV1Query, useSpacesCreateSetupV1Mutation, useSpacesGetSetupV1Query, useLazySpacesGetSetupV1Query, useSpacesUpdateSetupV1Mutation, useSpacesGetOneV1Query, useLazySpacesGetOneV1Query, useSpacesUpdateV1Mutation, useSpacesDeleteV1Mutation, useSpaceAuditGetAuditLogV1Query, useLazySpaceAuditGetAuditLogV1Query, useSpaceAuditGetAuditLogActorsV1Query, useLazySpaceAuditGetAuditLogActorsV1Query, useSpaceSafesCreateV1Mutation, useSpaceSafesGetV1Query, useLazySpaceSafesGetV1Query, useSpaceSafesDeleteV1Mutation, useSpaceSafesGetAllV1Query, useLazySpaceSafesGetAllV1Query, useMembersInviteUserV1Mutation, useMembersAcceptInviteV1Mutation, useMembersDeclineInviteV1Mutation, useMembersRenewInviteV1Mutation, useMembersGetUsersV1Query, useLazyMembersGetUsersV1Query, useMembersSelfRemoveV1Mutation, useMembersGetMembershipV1Query, useLazyMembersGetMembershipV1Query, useMembersUpdateRoleV1Mutation, useMembersUpdateAliasV1Mutation, useMembersRemoveUserV1Mutation, useSpaceCounterfactualSafesGetV1Query, useLazySpaceCounterfactualSafesGetV1Query, useSpaceTransactionsGetTransactionQueueV1Query, useLazySpaceTransactionsGetTransactionQueueV1Query, useSpaceTransactionsProposeTransactionV1Mutation, useSpaceTransactionsGetNotesV1Query, useLazySpaceTransactionsGetNotesV1Query, useSpaceTransactionsDeleteNoteV1Mutation, usePoliciesCreateConfigurationRequestV1Mutation, usePoliciesDeleteConfigurationRequestV1Mutation, useSpacePoliciesGetActivePoliciesV1Query, useLazySpacePoliciesGetActivePoliciesV1Query, useSpacePoliciesGetPendingPoliciesV1Query, useLazySpacePoliciesGetPendingPoliciesV1Query } = injectedRtkApi;
