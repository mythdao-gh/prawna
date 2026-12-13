import { useEffect } from "../../../../stubs/react.js";
import { hypernativeApi } from "../../../../@safe-global/store/hypernative/hypernativeApi.js";
import { HYPERNATIVE_OAUTH_CONFIG } from "../services/oauth.js";
import { AUTH_COOKIE_CHANGE_EVENT, clearAuthCookie, getAuthCookieData, getUsableRefreshToken, markRefreshAbandoned } from "../../store/cookieStorage.js";
import { getNextRefreshStep, getRefreshDelayMs, refreshAuthToken } from "../../services/tokenRefresh.js";
/**
* Keeps the Hypernative access token fresh with the refresh token from the auth cookie.
* Mount it once per app: every mounted copy runs its own refresh loop.
*/
export const useHypernativeTokenRefresh = () => {
	const [exchangeToken] = hypernativeApi.useExchangeTokenMutation();
	useEffect(() => {
		let timer;
		let isBusy = false;
		let isWaitingForOnline = false;
		let isUnmounted = false;
		const exchange = (refreshToken) => exchangeToken({
			grant_type: "refresh_token",
			client_id: HYPERNATIVE_OAUTH_CONFIG.clientId,
			refresh_token: refreshToken
		}).unwrap();
		const runAfter = (delayMs, task) => {
			clearTimeout(timer);
			timer = setTimeout(task, delayMs);
		};
		const attemptRefresh = async (refreshToken, attempt) => {
			isBusy = true;
			const outcome = await refreshAuthToken(refreshToken, exchange);
			if (isUnmounted) {
				return;
			}
			const step = getNextRefreshStep(outcome, attempt, navigator.onLine);
			if (step.type === "retry") {
				runAfter(step.delayMs, () => attemptRefresh(refreshToken, attempt + 1));
				return;
			}
			isBusy = false;
			if (step.type === "sign-out") {
				clearAuthCookie();
			} else if (step.type === "abandon") {
				markRefreshAbandoned(refreshToken);
			} else if (step.type === "wait-for-online") {
				isWaitingForOnline = true;
			} else {
				scheduleRefresh();
			}
		};
		const scheduleRefresh = () => {
			if (isBusy || isWaitingForOnline) {
				return;
			}
			const data = getAuthCookieData();
			const refreshToken = data ? getUsableRefreshToken(data) : undefined;
			if (!data || !refreshToken) {
				clearTimeout(timer);
				return;
			}
			runAfter(getRefreshDelayMs(data.expiry, Date.now()), () => attemptRefresh(refreshToken, 0));
		};
		const handleOnline = () => {
			isWaitingForOnline = false;
			scheduleRefresh();
		};
		// Timers can stall while the device sleeps, so re-check whenever the app comes back
		const handleVisibilityChange = () => {
			if (document.visibilityState === "visible") {
				scheduleRefresh();
			}
		};
		document.addEventListener("visibilitychange", handleVisibilityChange);
		window.addEventListener("focus", scheduleRefresh);
		window.addEventListener("online", handleOnline);
		window.addEventListener(AUTH_COOKIE_CHANGE_EVENT, scheduleRefresh);
		scheduleRefresh();
		return () => {
			isUnmounted = true;
			clearTimeout(timer);
			document.removeEventListener("visibilitychange", handleVisibilityChange);
			window.removeEventListener("focus", scheduleRefresh);
			window.removeEventListener("online", handleOnline);
			window.removeEventListener(AUTH_COOKIE_CHANGE_EVENT, scheduleRefresh);
		};
	}, [exchangeToken]);
};
