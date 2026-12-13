import { useEffect, useRef } from "../stubs/react.js";
import { useAppDispatch } from "../store/index.js";
import { setUnauthenticated } from "../store/authSlice.js";
import reconcileAuth from "../store/reconcileAuth.js";
import { logError, Errors } from "../services/exceptions/index.js";
export const LOGGING_OUT_KEY = "logging_out";
/**
* Reconciles auth state with the backend after a logout redirect.
*
* useLogout writes a flag to sessionStorage before the form submit navigates away.
* After the redirect lands back in the app, this hook reads the flag and calls /v1/auth/me:
*   - 200 → cookie still valid, restore authenticated state
*   - 403 → cookie cleared, confirm unauthenticated
*/
export const useLogoutCallback = () => {
	const dispatch = useAppDispatch();
	const hasProcessed = useRef(false);
	useEffect(() => {
		const isLoggingOut = sessionStorage.getItem(LOGGING_OUT_KEY);
		if (!isLoggingOut || hasProcessed.current) return;
		hasProcessed.current = true;
		const process = async () => {
			const result = await reconcileAuth(dispatch);
			const logoutNotUnauthenticated = result !== "unauthenticated";
			if (logoutNotUnauthenticated) {
				logError(Errors._109);
			}
			if (result === "error") {
				dispatch(setUnauthenticated());
			}
			sessionStorage.removeItem(LOGGING_OUT_KEY);
		};
		void process();
	}, [dispatch]);
};
