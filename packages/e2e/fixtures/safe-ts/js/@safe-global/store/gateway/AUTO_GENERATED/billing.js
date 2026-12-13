import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["billing"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({
		billingGetSubscriptionsV1: build.query({
			query: (queryArg) => ({
				url: `/v1/billing/spaces/${queryArg.spaceId}/subscriptions`,
				params: { status: queryArg.status }
			}),
			providesTags: ["billing"]
		}),
		billingGetTrialPlansV1: build.query({
			query: () => ({ url: `/v1/billing/trial-plans` }),
			providesTags: ["billing"]
		}),
		billingGetPlanV1: build.query({
			query: (queryArg) => ({ url: `/v1/billing/plans/${queryArg.planId}` }),
			providesTags: ["billing"]
		}),
		billingGetSessionUrlV1: build.query({
			query: (queryArg) => ({
				url: `/v1/billing/spaces/${queryArg.spaceId}/session-url`,
				params: { returnUrl: queryArg.returnUrl }
			}),
			providesTags: ["billing"]
		}),
		billingGetSpacePaymentLinksV1: build.query({
			query: (queryArg) => ({ url: `/v1/billing/spaces/${queryArg.spaceId}/payment-links` }),
			providesTags: ["billing"]
		}),
		billingGetCheckoutUrlV1: build.query({
			query: (queryArg) => ({
				url: `/v1/billing/spaces/${queryArg.spaceId}/payment-links/${queryArg.paymentLinkId}/checkout-url`,
				params: { returnUrl: queryArg.returnUrl }
			}),
			providesTags: ["billing"]
		}),
		billingPreviewSubscriptionUpdateV1: build.query({
			query: (queryArg) => ({
				url: `/v1/billing/spaces/${queryArg.spaceId}/subscriptions/${queryArg.subscriptionId}/preview-update`,
				params: { planId: queryArg.planId }
			}),
			providesTags: ["billing"]
		}),
		billingUpdateSubscriptionV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/billing/spaces/${queryArg.spaceId}/subscriptions/${queryArg.subscriptionId}`,
				method: "PATCH",
				body: queryArg.updateSubscriptionDto
			}),
			invalidatesTags: ["billing"]
		}),
		billingGetCheckoutSessionV1: build.query({
			query: (queryArg) => ({ url: `/v1/billing/sessions/${queryArg.sessionId}` }),
			providesTags: ["billing"]
		})
	}),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { useBillingGetSubscriptionsV1Query, useLazyBillingGetSubscriptionsV1Query, useBillingGetTrialPlansV1Query, useLazyBillingGetTrialPlansV1Query, useBillingGetPlanV1Query, useLazyBillingGetPlanV1Query, useBillingGetSessionUrlV1Query, useLazyBillingGetSessionUrlV1Query, useBillingGetSpacePaymentLinksV1Query, useLazyBillingGetSpacePaymentLinksV1Query, useBillingGetCheckoutUrlV1Query, useLazyBillingGetCheckoutUrlV1Query, useBillingPreviewSubscriptionUpdateV1Query, useLazyBillingPreviewSubscriptionUpdateV1Query, useBillingUpdateSubscriptionV1Mutation, useBillingGetCheckoutSessionV1Query, useLazyBillingGetCheckoutSessionV1Query } = injectedRtkApi;
