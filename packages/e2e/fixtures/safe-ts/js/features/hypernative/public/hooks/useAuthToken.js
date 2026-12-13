import { useEffect, useState, useCallback } from "../../../../stubs/react.js";
import { AUTH_COOKIE_CHANGE_EVENT, clearAuthCookie, getAuthCookieData, setAuthCookie, toAuthorizationValue } from "../../store/cookieStorage.js";
/**
* Polling interval in milliseconds
* Used to check authentication state periodically
*/
const AUTH_POLLING_INTERVAL = 5e3;
/**
* Hook to retrieve authentication token and status from cookie storage
* @returns Object containing token value, isAuthenticated flag, and isExpired flag
*/
export const useAuthToken = () => {
	const [authState, setAuthState] = useState({
		token: undefined,
		isAuthenticated: false,
		isExpired: false
	});
	const checkAuthState = useCallback(() => {
		const { token, tokenType, expiry } = getAuthCookieData() || {};
		// isExpired should only be true when a token exists AND it's expired
		// If no token exists, isExpired should be false (not expired, just not authenticated)
		const isExpired = !!token && (expiry === undefined || Date.now() >= expiry);
		// The cookie outlives the access token while a refresh is possible, so hide an expired token
		const newToken = token && !isExpired ? toAuthorizationValue({
			token,
			tokenType
		}) : undefined;
		const newIsAuthenticated = !!newToken;
		setAuthState((prevState) => {
			// Only update state if values actually changed
			if (prevState.token === newToken && prevState.isAuthenticated === newIsAuthenticated && prevState.isExpired === isExpired) {
				return prevState;
			}
			return {
				token: newToken,
				isAuthenticated: newIsAuthenticated,
				isExpired
			};
		});
	}, []);
	const setToken = (tokens) => {
		setAuthCookie(tokens);
		checkAuthState();
	};
	const clearToken = () => {
		clearAuthCookie();
		setAuthState({
			token: undefined,
			isAuthenticated: false,
			isExpired: false
		});
	};
	// Update auth state when cookies change (e.g., from other tabs or the token refresh)
	useEffect(() => {
		// Check auth state when storage event occurs
		const handleStorageEvent = () => checkAuthState();
		window.addEventListener("storage", handleStorageEvent);
		window.addEventListener(AUTH_COOKIE_CHANGE_EVENT, checkAuthState);
		// Additionally, check auth state periodically to catch cookie changes
		const interval = setInterval(checkAuthState, AUTH_POLLING_INTERVAL);
		checkAuthState();
		return () => {
			window.removeEventListener("storage", handleStorageEvent);
			window.removeEventListener(AUTH_COOKIE_CHANGE_EVENT, checkAuthState);
			clearInterval(interval);
		};
	}, [checkAuthState]);
	return [
		authState,
		setToken,
		clearToken
	];
};
