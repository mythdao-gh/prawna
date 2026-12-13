import { useMemo, useState } from "../../../../../stubs/react.js";
import { useAppDispatch, useAppSelector } from "../../../../../store/index.js";
import { selectCenterNotifications, selectNotifications, readNotification, closeNotification, deleteAllNotifications } from "../../../../../store/notificationsSlice.js";
import { trackEvent } from "../../../../../services/analytics/index.js";
import { OVERVIEW_EVENTS } from "../../../../../services/analytics/events/overview.js";
import { useShowNotificationsRenewalMessage } from "../../../../settings/PushNotifications/hooks/useShowNotificationsRenewalMessage.js";
export const NOTIFICATION_CENTER_LIMIT = 4;
const useNotificationsPopover = () => {
	useShowNotificationsRenewalMessage();
	const dispatch = useAppDispatch();
	const notifications = useAppSelector(selectCenterNotifications);
	// Opening the bell dismisses every visible toast, errors included — so that sweep needs the
	// unfiltered list.
	const allNotifications = useAppSelector(selectNotifications);
	const [anchorEl, setAnchorEl] = useState(null);
	const [showAll, setShowAll] = useState(false);
	const open = Boolean(anchorEl);
	const chronologicalNotifications = useMemo(() => {
		return notifications.slice().sort((a, b) => b.timestamp - a.timestamp);
	}, [notifications]);
	const canExpand = notifications.length > NOTIFICATION_CENTER_LIMIT + 1;
	const notificationsToShow = showAll || !canExpand ? chronologicalNotifications : chronologicalNotifications.slice(0, NOTIFICATION_CENTER_LIMIT);
	const unreadCount = useMemo(() => notifications.filter(({ isRead }) => !isRead).length, [notifications]);
	const handleRead = () => {
		notificationsToShow.forEach(({ isRead, id }) => {
			if (!isRead) {
				dispatch(readNotification({ id }));
			}
		});
		setShowAll(false);
	};
	const handleClick = (event) => {
		if (!open) {
			trackEvent(OVERVIEW_EVENTS.NOTIFICATION_CENTER);
			allNotifications.forEach(({ isDismissed, id }) => {
				if (!isDismissed) {
					dispatch(closeNotification({ id }));
				}
			});
		} else {
			handleRead();
		}
		setAnchorEl(open ? null : event.currentTarget);
	};
	const handleClose = () => {
		if (open) {
			handleRead();
			setShowAll(false);
		}
		setAnchorEl(null);
	};
	const handleClear = () => {
		dispatch(deleteAllNotifications());
	};
	return {
		notifications,
		notificationsToShow,
		unreadCount,
		open,
		anchorEl,
		showAll,
		setShowAll,
		canExpand,
		handleClick,
		handleClose,
		handleClear
	};
};
export default useNotificationsPopover;
