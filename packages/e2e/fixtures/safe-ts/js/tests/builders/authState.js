const HOUR_MS = 60 * 60 * 1e3;
/** The `auth` slice of a user whose session is valid for another hour. */
export const signedInAuthState = () => ({
	sessionExpiresAt: Date.now() + HOUR_MS,
	landingSpaceHint: null,
	isStoreHydrated: true,
	cfSafeSynced: true,
	isOidcLoginPending: false,
	isSessionCheckPending: false
});
