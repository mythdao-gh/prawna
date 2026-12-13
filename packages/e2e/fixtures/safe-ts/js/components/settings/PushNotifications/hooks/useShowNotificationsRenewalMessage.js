import useSafeInfo from "../../../../hooks/useSafeInfo.js";
import { selectNotifications, showNotification } from "../../../../store/notificationsSlice.js";
import { useEffect, useMemo } from "../../../../stubs/react.js";
import { useNotificationPreferences } from "./useNotificationPreferences.js";
import useWallet from "../../../../hooks/wallets/useWallet.js";
import { useAppDispatch, useAppSelector } from "../../../../store/index.js";
import useIsWrongChain from "../../../../hooks/useIsWrongChain.js";
import { useIsNotificationsRenewalEnabled, useNotificationsTokenVersion } from "./useNotificationsTokenVersion.js";
import { useNotificationsRenewal } from "./useNotificationsRenewal.js";
import { NotificationsTokenVersion } from "../../../../services/push-notifications/preferences.js";
import { RENEWAL_MESSAGE, RENEWAL_NOTIFICATION_KEY } from "../../../../@safe-global/views/components/settings/PushNotifications/constants.js";
/**
* Hook to show a notification to renew the notifications token if needed.
*/
export const useShowNotificationsRenewalMessage = () => {
	const { safe, safeLoaded } = useSafeInfo();
	const { getPreferences } = useNotificationPreferences();
	const preferences = getPreferences(safe.chainId, safe.address.value);
	const wallet = useWallet();
	const dispatch = useAppDispatch();
	const isWrongChain = useIsWrongChain();
	const { safeTokenVersion, setTokenVersion } = useNotificationsTokenVersion();
	const isNotificationsRenewalEnabled = useIsNotificationsRenewalEnabled();
	const notifications = useAppSelector(selectNotifications);
	const { renewNotifications } = useNotificationsRenewal();
	const notificationGroupKey = useMemo(() => `${RENEWAL_NOTIFICATION_KEY}-${safe.chainId}-${safe.address.value}`, [safe.chainId, safe.address.value]);
	// Check if a renewal notification is already present
	const hasNotificationMessage = useMemo(() => notifications.some((notification) => notification.groupKey === notificationGroupKey), [notifications, notificationGroupKey]);
	useEffect(() => {
		if (!!wallet && !!preferences && safeLoaded && !isWrongChain && !safeTokenVersion && !hasNotificationMessage && isNotificationsRenewalEnabled) {
			dispatch(showNotification({
				message: RENEWAL_MESSAGE,
				variant: "warning",
				groupKey: notificationGroupKey,
				link: {
					onClick: renewNotifications,
					title: "Sign"
				}
			}));
			// Set the token version to V1 to avoid showing the notification again
			setTokenVersion(NotificationsTokenVersion.V1);
		}
	}, [
		dispatch,
		renewNotifications,
		preferences,
		safeLoaded,
		notificationGroupKey,
		safeTokenVersion,
		isWrongChain,
		hasNotificationMessage,
		wallet,
		setTokenVersion,
		isNotificationsRenewalEnabled
	]);
};
