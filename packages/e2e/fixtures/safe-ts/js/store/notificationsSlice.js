import { createSelector, createSlice } from "../stubs/@reduxjs__toolkit.js";
const initialState = [];
export const notificationsSlice = createSlice({
	name: "notifications",
	initialState,
	reducers: {
		enqueueNotification: (state, { payload }) => {
			return [...state, payload];
		},
		closeNotification: (state, { payload }) => {
			return state.map((notification) => {
				return notification.id === payload.id ? {
					...notification,
					isDismissed: true
				} : notification;
			});
		},
		closeByGroupKey: (state, { payload }) => {
			return state.map((notification) => {
				return notification.groupKey === payload.groupKey ? {
					...notification,
					isDismissed: true
				} : notification;
			});
		},
		deleteNotification: (state, { payload }) => {
			return state.filter((notification) => notification.id !== payload.id);
		},
		deleteAllNotifications: () => {
			return [];
		},
		readNotification: (state, { payload }) => {
			return state.map((notification) => {
				return notification.id === payload.id ? {
					...notification,
					isRead: true
				} : notification;
			});
		}
	}
});
export const { closeNotification, closeByGroupKey, deleteAllNotifications, readNotification } = notificationsSlice.actions;
export const showNotification = (payload) => {
	return (dispatch) => {
		const id = Math.random().toString(32).slice(2);
		const notification = {
			...payload,
			id,
			timestamp: new Date().getTime()
		};
		dispatch(notificationsSlice.actions.enqueueNotification(notification));
		return id;
	};
};
export const selectNotifications = (state) => {
	return state[notificationsSlice.name];
};
/**
* What the notification center lists. Failures are transient: they are shown as a toast and,
* when a tx flow is on screen, inline in the flow — they are never kept as a record here.
*/
export const selectCenterNotifications = createSelector(selectNotifications, (notifications) => notifications.filter(({ variant }) => variant !== "error"));
