import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["notifications"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({
		notificationsRegisterDeviceV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/register/notifications`,
				method: "POST",
				body: queryArg.registerDeviceDto
			}),
			invalidatesTags: ["notifications"]
		}),
		notificationsUnregisterDeviceV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/chains/${queryArg.chainId}/notifications/devices/${queryArg.uuid}`,
				method: "DELETE"
			}),
			invalidatesTags: ["notifications"]
		}),
		notificationsUnregisterSafeV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/chains/${queryArg.chainId}/notifications/devices/${queryArg.uuid}/safes/${queryArg.safeAddress}`,
				method: "DELETE"
			}),
			invalidatesTags: ["notifications"]
		}),
		notificationsUpsertSubscriptionsV2: build.mutation({
			query: (queryArg) => ({
				url: `/v2/register/notifications`,
				method: "POST",
				body: queryArg.upsertSubscriptionsDto
			}),
			invalidatesTags: ["notifications"]
		}),
		notificationsGetSafeSubscriptionV2: build.query({
			query: (queryArg) => ({ url: `/v2/chains/${queryArg.chainId}/notifications/devices/${queryArg.deviceUuid}/safes/${queryArg.safeAddress}` }),
			providesTags: ["notifications"]
		}),
		notificationsDeleteSubscriptionV2: build.mutation({
			query: (queryArg) => ({
				url: `/v2/chains/${queryArg.chainId}/notifications/devices/${queryArg.deviceUuid}/safes/${queryArg.safeAddress}`,
				method: "DELETE"
			}),
			invalidatesTags: ["notifications"]
		}),
		notificationsDeleteAllSubscriptionsV2: build.mutation({
			query: (queryArg) => ({
				url: `/v2/notifications/subscriptions`,
				method: "DELETE",
				body: queryArg.deleteAllSubscriptionsDto
			}),
			invalidatesTags: ["notifications"]
		}),
		notificationsDeleteDeviceV2: build.mutation({
			query: (queryArg) => ({
				url: `/v2/chains/${queryArg.chainId}/notifications/devices/${queryArg.deviceUuid}`,
				method: "DELETE"
			}),
			invalidatesTags: ["notifications"]
		})
	}),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { useNotificationsRegisterDeviceV1Mutation, useNotificationsUnregisterDeviceV1Mutation, useNotificationsUnregisterSafeV1Mutation, useNotificationsUpsertSubscriptionsV2Mutation, useNotificationsGetSafeSubscriptionV2Query, useLazyNotificationsGetSafeSubscriptionV2Query, useNotificationsDeleteSubscriptionV2Mutation, useNotificationsDeleteAllSubscriptionsV2Mutation, useNotificationsDeleteDeviceV2Mutation } = injectedRtkApi;
