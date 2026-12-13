import { useCallback } from "../../../../stubs/react.js";
import { useSeatTrim } from "./useSeatTrim.js";
import { useStartCheckout } from "./useStartCheckout.js";
export const useSeatTrimCheckout = (spaceId, returnPathname) => {
	const { seatCount, needsTrim, trim, isTrimming, error: trimError } = useSeatTrim(spaceId);
	const { startCheckout, isRedirecting, isError: isCheckoutError } = useStartCheckout(spaceId, returnPathname);
	const checkout = useCallback(async (paymentLinkId, removed = []) => {
		if (removed.length > 0 && !await trim(removed)) return false;
		await startCheckout(paymentLinkId);
		return true;
	}, [trim, startCheckout]);
	const error = trimError ?? (isCheckoutError ? "We couldn’t start the checkout. Please try again." : undefined);
	return {
		seatCount,
		needsTrim,
		checkout,
		isBusy: isRedirecting || isTrimming,
		error
	};
};
