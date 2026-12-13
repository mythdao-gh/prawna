import { useCallback, useEffect } from "../stubs/react.js";
import { showNotification, closeNotification } from "../store/notificationsSlice.js";
import useSafeInfo from "./useSafeInfo.js";
import { useAppDispatch } from "../store/index.js";
import { AppRoutes } from "../config/routes.js";
import useIsSafeOwner from "./useIsSafeOwner.js";
import useSafeAddress from "./useSafeAddress.js";
import useLocalStorage from "../services/local-storage/useLocalStorage.js";
import { isValidSafeVersion } from "../@safe-global/utils/services/contracts/utils.js";
import { getMastercopyAction } from "../@safe-global/utils/services/contracts/safeContracts.js";
import { isNonCriticalUpdate } from "../@safe-global/utils/utils/chains.js";
import { useSafeLinkQuery } from "./useSafeLinkQuery.js";
const CLI_LINK = {
	href: "https://github.com/5afe/safe-cli",
	title: "Get CLI"
};
const DISMISS_NOTIFICATION_KEY = "dismissUpdateSafe";
const OUTDATED_VERSION_KEY = "safe-outdated-version";
const isUpdateSafeNotification = (groupKey) => {
	return groupKey === OUTDATED_VERSION_KEY;
};
/**
* General-purpose notifications relating to the entire Safe
*/
const useSafeNotifications = () => {
	const [dismissedUpdateNotifications, setDismissedUpdateNotifications] = useLocalStorage(DISMISS_NOTIFICATION_KEY);
	const dispatch = useAppDispatch();
	const safeLinkQuery = useSafeLinkQuery();
	const { safe, safeAddress } = useSafeInfo();
	const { chainId, version } = safe;
	const isOwner = useIsSafeOwner();
	const urlSafeAddress = useSafeAddress();
	// Derived from the shared mastercopy decision. This notification intentionally
	// ignores the deployer (unlike the dashboard/settings surfaces).
	const mastercopyAction = getMastercopyAction(safe);
	const isCriticalUpdate = !isNonCriticalUpdate(version);
	const isSupportedVersion = isValidSafeVersion(version);
	const dismissUpdateNotification = useCallback((groupKey) => {
		const EXPIRY_DAYS = 90;
		if (!isUpdateSafeNotification(groupKey)) return;
		const expiryDate = Date.now() + EXPIRY_DAYS * 24 * 60 * 60 * 1e3;
		const newState = {
			...dismissedUpdateNotifications,
			[safe.chainId]: {
				...dismissedUpdateNotifications?.[safe.chainId],
				[safe.address.value]: expiryDate
			}
		};
		setDismissedUpdateNotifications(newState);
	}, [
		dismissedUpdateNotifications,
		safe.address.value,
		safe.chainId,
		setDismissedUpdateNotifications
	]);
	/**
	* Show a notification when the Safe version is out of date
	*/
	useEffect(() => {
		if (safeAddress !== urlSafeAddress) return;
		if (!isOwner) return;
		const dismissedNotificationTimestamp = dismissedUpdateNotifications?.[chainId]?.[safeAddress];
		if (dismissedNotificationTimestamp !== undefined) {
			if (Date.now() >= dismissedNotificationTimestamp) {
				const newState = { ...dismissedUpdateNotifications };
				delete newState?.[chainId]?.[safeAddress];
				setDismissedUpdateNotifications(newState);
			} else {
				return;
			}
		}
		// Is Safe version outdated?
		// Non-critical Safe upgrades (versions >= '1.3.0') intentionally skip notifications
		if (mastercopyAction !== "update" || !isCriticalUpdate) return;
		const isUnsupported = !isSupportedVersion;
		const id = dispatch(showNotification({
			variant: "warning",
			groupKey: OUTDATED_VERSION_KEY,
			message: isUnsupported ? `Safe account version ${version} is not supported by this web app anymore. You can update your Safe account via the CLI.` : `Your Safe account version ${version} is out of date. Please update it.`,
			link: isUnsupported ? CLI_LINK : {
				href: {
					pathname: AppRoutes.settings.setup,
					query: safeLinkQuery
				},
				title: "Update Safe account"
			},
			onClose: () => dismissUpdateNotification(OUTDATED_VERSION_KEY)
		}));
		return () => {
			dispatch(closeNotification({ id }));
		};
	}, [
		dispatch,
		mastercopyAction,
		isCriticalUpdate,
		isSupportedVersion,
		version,
		safeLinkQuery,
		isOwner,
		safeAddress,
		urlSafeAddress,
		chainId,
		dismissedUpdateNotifications,
		setDismissedUpdateNotifications,
		dismissUpdateNotification
	]);
	/**
	* Notification for unsupported master copy has been moved to the
	* "Attention required" panel on the dashboard (MastercopyWarning component)
	* to consolidate all warning banners in one place.
	*/
};
export default useSafeNotifications;
