import { cgwApi } from "../@safe-global/store/gateway/AUTO_GENERATED/auth.js";
import { setAuthenticated, setUnauthenticated, SESSION_LIFETIME_MS } from "./authSlice.js";
const isUnauthorized = (error) => typeof error === "object" && error !== null && "status" in error && error.status === 403;
/**
* Calls /v1/auth/me to check the current session and updates Redux auth state accordingly.
* Returns `'authenticated'` if the session is valid, `'unauthenticated'` if the server
* confirmed the session is invalid (403), or `'error'` for transient failures (network
* errors, 5xx) which leave auth state unchanged.
*/
const reconcileAuth = async (dispatch) => {
	try {
		await dispatch(cgwApi.endpoints.authGetMeV1.initiate()).unwrap();
		dispatch(setAuthenticated(Date.now() + SESSION_LIFETIME_MS));
		return "authenticated";
	} catch (error) {
		if (isUnauthorized(error)) {
			dispatch(setUnauthenticated());
			return "unauthenticated";
		}
		return "error";
	}
};
export default reconcileAuth;
