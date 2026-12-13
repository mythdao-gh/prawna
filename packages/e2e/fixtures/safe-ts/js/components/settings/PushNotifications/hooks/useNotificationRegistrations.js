import { useNotificationsRegisterDeviceV1Mutation, useNotificationsUnregisterDeviceV1Mutation, useNotificationsUnregisterSafeV1Mutation } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/notifications.js";
import isEmpty from "../../../../stubs/lodash.js";
import { useAppDispatch } from "../../../../store/index.js";
import { showNotification } from "../../../../store/notificationsSlice.js";
import { useNotificationPreferences } from "./useNotificationPreferences.js";
import { trackEvent } from "../../../../services/analytics/index.js";
import { PUSH_NOTIFICATION_EVENTS } from "../../../../services/analytics/events/push-notifications.js";
import { getRegisterDevicePayload, isPermissionBlocked, requestNotificationPermission } from "../logic.js";
import { DISABLE_FAILED_MESSAGE, ENABLE_FAILED_MESSAGE, PERMISSION_BLOCKED_MESSAGE, PERMISSION_REQUIRED_MESSAGE, RETRY_MESSAGE, SIGNATURE_REJECTED_MESSAGE } from "../../../../@safe-global/views/components/settings/PushNotifications/constants.js";
import { isWalletRejection } from "../../../../utils/wallets.js";
import { logError } from "../../../../services/exceptions/index.js";
import { asError } from "../../../../@safe-global/utils/services/exceptions/utils.js";
import ErrorCodes from "../../../../@safe-global/utils/services/exceptions/ErrorCodes.js";
import { getRtkQueryErrorMessage } from "../../../../utils/rtkQuery.js";
import useWallet from "../../../../hooks/wallets/useWallet.js";
import { NotificationsTokenVersion } from "../../../../services/push-notifications/preferences.js";
import { useNotificationsTokenVersion } from "./useNotificationsTokenVersion.js";
// Turns a failure into user-facing copy: gateway errors carry their own reason, while thrown
// errors are raw JS and stay generic apart from a rejected signature
const getFailureMessage = (prefix, error) => {
	if (error instanceof Error && isWalletRejection(error)) {
		return SIGNATURE_REJECTED_MESSAGE;
	}
	const reason = error && !(error instanceof Error) ? getRtkQueryErrorMessage(error) : RETRY_MESSAGE;
	return `${prefix} ${reason}`;
};
const registrationFlow = async (registrationFn, callback, onError) => {
	let success = false;
	let error;
	try {
		const response = await registrationFn;
		// The gateway returns an empty body on success, so a populated one means failure even on a 2xx.
		// Mutations resolve with { error } rather than rejecting; only payload/signing failures reach the catch
		success = !response.error && isEmpty(response.data);
		error = response.error;
	} catch (e) {
		error = asError(e);
		logError(ErrorCodes._633, e);
	}
	if (success) {
		callback();
	} else {
		onError(error);
	}
	return success;
};
export const useNotificationRegistrations = () => {
	const dispatch = useAppDispatch();
	const wallet = useWallet();
	const { setTokenVersion } = useNotificationsTokenVersion();
	const { uuid, createPreferences, deletePreferences, deleteAllChainPreferences } = useNotificationPreferences();
	// RTK mutation hooks
	const [triggerRegisterDevice] = useNotificationsRegisterDeviceV1Mutation();
	const [triggerUnregisterDevice] = useNotificationsUnregisterDeviceV1Mutation();
	const [triggerUnregisterSafe] = useNotificationsUnregisterSafeV1Mutation();
	const showErrorNotification = (message) => {
		dispatch(showNotification({
			message,
			variant: "error",
			// Distinct from the success toasts' 'notifications' group so a concurrent success cannot auto-close an error
			groupKey: "notifications-error"
		}));
	};
	const onUnregisterError = (error) => showErrorNotification(getFailureMessage(DISABLE_FAILED_MESSAGE, error));
	const registerNotifications = async (safesToRegister) => {
		if (!uuid || !wallet) {
			return false;
		}
		// Request permission before the first await so the browser prompt opens within the click's
		// user activation; getToken would otherwise request it after async work, which browsers can auto-deny
		const isGranted = await requestNotificationPermission();
		if (!isGranted) {
			showErrorNotification(isPermissionBlocked() ? PERMISSION_BLOCKED_MESSAGE : PERMISSION_REQUIRED_MESSAGE);
			return false;
		}
		const register = async () => {
			const payload = await getRegisterDevicePayload({
				uuid,
				safesToRegister,
				wallet
			});
			return triggerRegisterDevice({ registerDeviceDto: payload });
		};
		return registrationFlow(register(), () => {
			createPreferences(safesToRegister);
			const totalRegistered = Object.values(safesToRegister).reduce((acc, safeAddresses) => acc + safeAddresses.length, 0);
			// Set the token version to V2 to indicate that the user has registered their token for the new notification service
			setTokenVersion(NotificationsTokenVersion.V2, safesToRegister);
			trackEvent({
				...PUSH_NOTIFICATION_EVENTS.REGISTER_SAFES,
				label: totalRegistered
			});
			dispatch(showNotification({
				message: `You will now receive notifications for ${totalRegistered > 1 ? "these Safe accounts" : "this Safe account"} in your browser.`,
				variant: "success",
				groupKey: "notifications"
			}));
		}, (error) => showErrorNotification(getFailureMessage(ENABLE_FAILED_MESSAGE, error)));
	};
	const unregisterSafeNotifications = async (chainId, safeAddress) => {
		if (uuid) {
			return registrationFlow(triggerUnregisterSafe({
				chainId,
				uuid,
				safeAddress
			}), () => {
				deletePreferences({ [chainId]: [safeAddress] });
				trackEvent(PUSH_NOTIFICATION_EVENTS.UNREGISTER_SAFE);
			}, onUnregisterError);
		}
	};
	const unregisterDeviceNotifications = async (chainId) => {
		if (uuid) {
			return registrationFlow(triggerUnregisterDevice({
				chainId,
				uuid
			}), () => {
				deleteAllChainPreferences(chainId);
				trackEvent(PUSH_NOTIFICATION_EVENTS.UNREGISTER_DEVICE);
			}, onUnregisterError);
		}
	};
	return {
		registerNotifications,
		unregisterSafeNotifications,
		unregisterDeviceNotifications
	};
};
