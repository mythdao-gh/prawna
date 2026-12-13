import { useCallback } from "../../../../stubs/react.js";
import { useLazyBillingGetSessionUrlV1Query } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/billing.js";
import { getPortalReturnUrl } from "./returnUrl.js";
import { useBillingSpaceId } from "./useBillingSpaceId.js";
import { navigateTo } from "../../../../utils/navigation.js";
export const useBillingPortal = (spaceId) => {
	const gatedSpaceId = useBillingSpaceId(spaceId);
	const [trigger, { isFetching, isError }] = useLazyBillingGetSessionUrlV1Query();
	const openPortal = useCallback(async () => {
		if (!gatedSpaceId) return;
		const result = await trigger({
			spaceId: gatedSpaceId,
			returnUrl: getPortalReturnUrl(gatedSpaceId)
		});
		if (result.data) navigateTo(result.data.url);
	}, [gatedSpaceId, trigger]);
	return {
		openPortal,
		isRedirecting: isFetching,
		isError
	};
};
