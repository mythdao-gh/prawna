import { useCallback } from "../../../../stubs/react.js";
import { useAppDispatch } from "../../../../store/index.js";
import { addOrUpdateSafe } from "../../../../store/addedSafesSlice.js";
import { upsertAddressBookEntries } from "../../../../store/addressBookSlice.js";
import { showNotification } from "../../../../store/notificationsSlice.js";
import { defaultSafeInfo } from "../../../../@safe-global/store/slices/SafeInfo/utils.js";
import { OVERVIEW_EVENTS, PIN_SAFE_LABELS } from "../../../../services/analytics/events/overview.js";
import { trackEvent } from "../../../../services/analytics/index.js";
/**
* Hook that provides a function to add a Safe to the trusted list.
*
* Used by:
* - SafeShieldContext (for untrusted Safe warning)
* - useTrustedSafesModal (for single additions)
*
* @returns trustSafe - function to add a Safe to the trusted list
*/
export function useTrustSafe() {
	const dispatch = useAppDispatch();
	const trustSafe = useCallback(({ chainId, address, name, owners, threshold }) => {
		if (!chainId || !address) return;
		dispatch(addOrUpdateSafe({ safe: {
			...defaultSafeInfo,
			chainId,
			address: { value: address },
			owners: owners ?? defaultSafeInfo.owners,
			threshold: threshold ?? defaultSafeInfo.threshold
		} }));
		if (name) {
			dispatch(upsertAddressBookEntries({
				chainIds: [chainId],
				address,
				name: name.trim()
			}));
		}
		dispatch(showNotification({
			title: "Safe confirmed",
			message: "This Safe has been added to your accounts",
			groupKey: `pin-safe-success-${address}`,
			variant: "success"
		}));
		trackEvent({
			...OVERVIEW_EVENTS.PIN_SAFE,
			label: PIN_SAFE_LABELS.pin
		});
		trackEvent(OVERVIEW_EVENTS.TRUSTED_SAFES_ADDED);
	}, [dispatch]);
	return { trustSafe };
}
