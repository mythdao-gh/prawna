import { useCallback } from "../../../../stubs/react.js";
import { useBillingUpdateSubscriptionV1Mutation, useLazyBillingPreviewSubscriptionUpdateV1Query } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/billing.js";
import { cgwApi as spacesApi } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { useAppDispatch } from "../../../../store/index.js";
import { isPlanChangeable } from "./subscription.js";
import { useBillingSpaceId } from "./useBillingSpaceId.js";
import { useSpaceSubscription } from "./useSpaceSubscription.js";
/** `removedSafes` leave the Workspace in the same request, before the plan changes. */
export const useChangePlan = (spaceId) => {
	const gatedSpaceId = useBillingSpaceId(spaceId);
	const dispatch = useAppDispatch();
	const { subscription, status } = useSpaceSubscription(spaceId);
	const [triggerPreview, preview] = useLazyBillingPreviewSubscriptionUpdateV1Query();
	const [update, change] = useBillingUpdateSubscriptionV1Mutation();
	const subscriptionId = gatedSpaceId && isPlanChangeable(status) ? subscription?.id : undefined;
	const canChange = subscriptionId !== undefined;
	const previewChange = useCallback((priceId) => {
		if (!gatedSpaceId || !subscriptionId) return;
		void triggerPreview({
			spaceId: gatedSpaceId,
			subscriptionId,
			planId: priceId
		});
	}, [
		gatedSpaceId,
		subscriptionId,
		triggerPreview
	]);
	const changePlan = useCallback(async (priceId, paymentLinkId, removedSafes = []) => {
		if (!gatedSpaceId || !subscriptionId) return false;
		const result = await update({
			spaceId: gatedSpaceId,
			subscriptionId,
			updateSubscriptionDto: {
				planId: priceId,
				paymentLinkId,
				...removedSafes.length > 0 && { removedSafes }
			}
		});
		if (removedSafes.length > 0) dispatch(spacesApi.util.invalidateTags(["spaces"]));
		return !("error" in result);
	}, [
		gatedSpaceId,
		subscriptionId,
		update,
		dispatch
	]);
	return {
		canChange,
		previewChange,
		preview: preview.data,
		isPreviewing: preview.isFetching,
		previewError: preview.error,
		changePlan,
		isChanging: change.isLoading,
		changeError: change.error
	};
};
