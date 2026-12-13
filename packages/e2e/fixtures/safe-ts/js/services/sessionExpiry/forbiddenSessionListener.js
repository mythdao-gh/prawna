import { isRejectedWithValue } from "../../stubs/@reduxjs__toolkit.js";
import { cgwClient, isCredentialRoute } from "../../@safe-global/store/gateway/cgwClient.js";
import { cgwApi as authApi } from "../../@safe-global/store/gateway/AUTO_GENERATED/auth.js";
import { isAuthenticated, setSessionCheckPending } from "../../store/authSlice.js";
import { isElevationRequiredError } from "../../features/oidc-auth/public/utils/elevation.js";
import { expireSession, isForbidden } from "./expireSession.js";
const CGW_ACTION_PREFIX = `${cgwClient.reducerPath}/`;
const AUTH_ME_ENDPOINT = "authGetMeV1";
const SAFENET_CHECK_REQUEST_ENDPOINT = "safenetChecksRequestCheckV1";
// Their 403 is no sign of a lost session: /me is the probe, and the Safenet route answers it for a refused Workspace
const NON_SESSION_FORBIDDEN = {
	[AUTH_ME_ENDPOINT]: true,
	[SAFENET_CHECK_REQUEST_ENDPOINT]: true
};
const isRecord = (value) => typeof value === "object" && value !== null;
const getRequestUrl = ({ meta }) => {
	const request = isRecord(meta) && isRecord(meta.baseQueryMeta) ? meta.baseQueryMeta.request : undefined;
	return isRecord(request) && typeof request.url === "string" ? request.url : undefined;
};
const getEndpointName = ({ meta }) => {
	const arg = isRecord(meta) ? meta.arg : undefined;
	return isRecord(arg) && typeof arg.endpointName === "string" ? arg.endpointName : undefined;
};
export const isSessionForbiddenRejection = (action, state) => {
	if (!action.type.startsWith(CGW_ACTION_PREFIX)) return false;
	if (!isAuthenticated(state)) return false;
	if (!isForbidden(action.payload) || isElevationRequiredError(action.payload)) return false;
	const endpoint = getEndpointName(action);
	if (endpoint && NON_SESSION_FORBIDDEN[endpoint]) return false;
	const url = getRequestUrl(action);
	return url !== undefined && isCredentialRoute(url);
};
// A single 403 is not proof the cookie is gone, so /v1/auth/me is asked before the session is expired.
export const forbiddenSessionListener = (listenerMiddleware) => {
	listenerMiddleware.startListening({
		matcher: isRejectedWithValue(),
		effect: async (action, { dispatch, getState, unsubscribe, subscribe }) => {
			if (!isSessionForbiddenRejection(action, getState())) return;
			unsubscribe();
			const probedSession = getState().auth.sessionExpiresAt;
			dispatch(setSessionCheckPending(true));
			const probe = dispatch(authApi.endpoints.authGetMeV1.initiate(undefined, { forceRefetch: true }));
			try {
				await probe.unwrap();
			} catch (error) {
				const isSameSession = getState().auth.sessionExpiresAt === probedSession;
				if (isForbidden(error) && isSameSession) dispatch(expireSession(window.location.pathname));
			} finally {
				probe.unsubscribe();
				dispatch(setSessionCheckPending(false));
				subscribe();
			}
		}
	});
};
