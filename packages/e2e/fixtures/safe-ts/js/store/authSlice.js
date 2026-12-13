import { createSlice } from "../stubs/@reduxjs__toolkit.js";
import { cgwApi as spacesApi } from "../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { cgwApi as usersApi } from "../@safe-global/store/gateway/AUTO_GENERATED/users.js";
/** Shared session expiry duration used wherever the FE dispatches setAuthenticated. */
export const SESSION_LIFETIME_MS = 24 * 60 * 60 * 1e3;
const initialState = {
	sessionExpiresAt: null,
	landingSpaceHint: null,
	isStoreHydrated: false,
	cfSafeSynced: false,
	isOidcLoginPending: false,
	isSessionCheckPending: false
};
export const authSlice = createSlice({
	name: "auth",
	initialState,
	reducers: {
		setAuthenticated: (state, { payload }) => {
			state.sessionExpiresAt = payload;
			state.isSessionCheckPending = false;
		},
		setUnauthenticated: (state) => {
			state.sessionExpiresAt = null;
			// Reset so CF sync re-runs on next sign-in
			state.cfSafeSynced = false;
			state.isSessionCheckPending = false;
		},
		setLandingSpaceHint: (state, { payload }) => {
			state.landingSpaceHint = payload;
		},
		setCfSafeSynced: (state, { payload }) => {
			state.cfSafeSynced = payload;
		},
		setIsOidcLoginPending: (state, { payload }) => {
			state.isOidcLoginPending = payload;
		},
		setSessionCheckPending: (state, { payload }) => {
			state.isSessionCheckPending = payload;
		}
	}
});
export const { setAuthenticated, setUnauthenticated, setLandingSpaceHint, setCfSafeSynced, setIsOidcLoginPending, setSessionCheckPending } = authSlice.actions;
export const isAuthenticated = (state) => {
	return !!state.auth.sessionExpiresAt && state.auth.sessionExpiresAt > Date.now();
};
/**
* The Workspace id last seen in a URL, for the `/spaces` redirect without an id only
* (useLandingSpaceId). All browser tabs share it, so it cannot tell which Workspace a page is in.
*/
export const selectLandingSpaceHint = (state) => {
	// State persisted before the rename has no such key
	return state.auth.landingSpaceHint ?? null;
};
export const selectIsStoreHydrated = (state) => {
	return state.auth.isStoreHydrated;
};
export const selectCfSafeSynced = (state) => {
	return state.auth.cfSafeSynced;
};
export const selectIsOidcLoginPending = (state) => {
	return state.auth.isOidcLoginPending;
};
export const selectIsSessionCheckPending = (state) => {
	return state.auth.isSessionCheckPending;
};
export const authListener = (listenerMiddleware) => {
	listenerMiddleware.startListening({
		actionCreator: authSlice.actions.setUnauthenticated,
		effect: (_action, { dispatch }) => {
			dispatch(spacesApi.util.invalidateTags(["spaces"]));
			dispatch(usersApi.util.invalidateTags(["users"]));
		}
	});
};
