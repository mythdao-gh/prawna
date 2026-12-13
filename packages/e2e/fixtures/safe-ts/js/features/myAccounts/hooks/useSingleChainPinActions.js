import { useCallback } from "../../../stubs/react.js";
import { useAppDispatch } from "../../../store/index.js";
import { addOrUpdateSafe, unpinSafe } from "../../../store/addedSafesSlice.js";
import { showNotification } from "../../../store/notificationsSlice.js";
import { shortenAddress } from "../../../@safe-global/utils/utils/formatters.js";
import { defaultSafeInfo } from "../../../@safe-global/store/slices/SafeInfo/utils.js";
import { OVERVIEW_EVENTS, PIN_SAFE_LABELS } from "../../../services/analytics/events/overview.js";
import { trackEvent } from "../../../services/analytics/index.js";
export function useSingleChainPinActions({ address, chainId, name, isPinned, threshold, owners }) {
	const dispatch = useAppDispatch();
	const handlePinClick = useCallback((e) => {
		e.stopPropagation();
		e.preventDefault();
		if (isPinned) {
			dispatch(unpinSafe({
				chainId,
				address
			}));
			dispatch(showNotification({
				title: "Safe removed",
				message: name ?? shortenAddress(address),
				groupKey: `unpin-safe-success-${address}`,
				variant: "success"
			}));
			trackEvent({
				...OVERVIEW_EVENTS.PIN_SAFE,
				label: PIN_SAFE_LABELS.unpin
			});
		} else {
			dispatch(addOrUpdateSafe({ safe: {
				...defaultSafeInfo,
				chainId,
				address: { value: address },
				owners,
				threshold
			} }));
			dispatch(showNotification({
				title: "Added to my accounts",
				message: name ?? shortenAddress(address),
				groupKey: `pin-safe-success-${address}`,
				variant: "success"
			}));
			trackEvent({
				...OVERVIEW_EVENTS.PIN_SAFE,
				label: PIN_SAFE_LABELS.pin
			});
		}
	}, [
		dispatch,
		address,
		chainId,
		name,
		isPinned,
		threshold,
		owners
	]);
	return { handlePinClick };
}
