import { BRAND_NAME } from "../../config/constants.js";
export const showNotification = (title, options) => {
	if (Notification.permission !== "granted" || document.hasFocus()) {
		return;
	}
	const notification = new Notification(title, {
		icon: "/images/safe-logo-green.png",
		...options
	});
	notification.onclick = () => {
		window.focus();
		notification.close();
	};
	setTimeout(() => {
		notification.close();
	}, 5e3);
};
export const NotificationMessages = {
	SIGNATURE_REQUEST: (appInfo) => ({
		title: "Signature request",
		options: { body: `${appInfo.name} wants you to sign a message. Open the ${BRAND_NAME} to continue.` }
	}),
	TRANSACTION_REQUEST: (appInfo) => ({
		title: "Transaction request",
		options: { body: `${appInfo.name} wants to submit a transaction. Open the ${BRAND_NAME} to continue.` }
	})
};
