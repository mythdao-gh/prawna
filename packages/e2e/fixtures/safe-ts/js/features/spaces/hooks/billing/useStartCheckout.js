import { useCallback } from "../../../../stubs/react.js";
import { useLazyBillingGetCheckoutUrlV1Query } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/billing.js";
import { getCheckoutReturnUrl } from "./returnUrl.js";
import { useBillingSpaceId } from "./useBillingSpaceId.js";
import { navigateTo } from "../../../../utils/navigation.js";
export const useStartCheckout = (spaceId, returnPathname) => {
	const gatedSpaceId = useBillingSpaceId(spaceId);
	const [trigger, { isFetching, isError }] = useLazyBillingGetCheckoutUrlV1Query();
	const startCheckout = useCallback(async (paymentLinkId) => {
		if (!gatedSpaceId) return;
		const result = await trigger({
			spaceId: gatedSpaceId,
			paymentLinkId,
			returnUrl: getCheckoutReturnUrl(gatedSpaceId, returnPathname)
		});
		if (result.data) navigateTo(result.data.url);
	}, [
		gatedSpaceId,
		returnPathname,
		trigger
	]);
	return {
		startCheckout,
		isRedirecting: isFetching,
		isError
	};
};
