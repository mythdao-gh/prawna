import { skipToken } from "../../../../stubs/@reduxjs__toolkit__query.js";
import { useBillingGetSubscriptionsV1Query } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/billing.js";
import { SPACE_REFRESH_OPTIONS } from "../refreshOptions.js";
import { getPlanStatus, selectCurrentSubscription, selectLatestSubscription } from "./subscription.js";
import { useBillingSpaceId } from "./useBillingSpaceId.js";
import { useRateLimitRetry } from "./useRateLimitRetry.js";
export const useSpaceSubscription = (spaceId) => {
	const gatedSpaceId = useBillingSpaceId(spaceId);
	const { currentData: data, isLoading, isFetching, isUninitialized, isError, error, refetch } = useBillingGetSubscriptionsV1Query(gatedSpaceId ? { spaceId: gatedSpaceId } : skipToken, SPACE_REFRESH_OPTIONS);
	const isRetrying = useRateLimitRetry({
		error,
		refetch
	});
	const subscription = selectCurrentSubscription(data);
	return {
		subscription,
		latestSubscription: selectLatestSubscription(data),
		status: getPlanStatus(subscription),
		/** Stripe holds a default payment method for the subscription or its customer; absent from older CGWs reads as false. */
		hasPaymentMethod: subscription?.hasPaymentMethod === true,
		isLoading: isLoading || isFetching && data === undefined || isRetrying,
		isUninitialized,
		isError: isError && !isRetrying,
		/** A last-known response is cached; a failed refetch keeps it, so `isError` alone does not mean the state is unknown. */
		hasData: data !== undefined,
		refetch
	};
};
