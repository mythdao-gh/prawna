import { createSlice } from "../stubs/@reduxjs__toolkit.js";
import { version } from "../markdown/terms/version.js";
export let CookieAndTermType = /* @__PURE__ */ function(CookieAndTermType) {
	CookieAndTermType["TERMS"] = "terms";
	CookieAndTermType["NECESSARY"] = "necessary";
	CookieAndTermType["UPDATES"] = "updates";
	CookieAndTermType["ANALYTICS"] = "analytics";
	return CookieAndTermType;
}({});
export const cookiesAndTermsInitialState = {
	[CookieAndTermType.TERMS]: undefined,
	[CookieAndTermType.NECESSARY]: undefined,
	[CookieAndTermType.UPDATES]: undefined,
	[CookieAndTermType.ANALYTICS]: undefined,
	termsVersion: undefined
};
export const cookiesAndTermsSlice = createSlice({
	name: `cookies_terms`,
	initialState: cookiesAndTermsInitialState,
	reducers: { saveCookieAndTermConsent: (_, { payload }) => payload }
});
export const selectCookies = (state) => state[cookiesAndTermsSlice.name];
export const hasAcceptedTerms = (state) => {
	const cookies = selectCookies(state);
	return cookies[CookieAndTermType.TERMS] === true && cookies.termsVersion === version;
};
export const hasConsentFor = (state, type) => {
	const cookies = selectCookies(state);
	return cookies[type] === true && cookies.termsVersion === version;
};
export const { saveCookieAndTermConsent } = cookiesAndTermsSlice.actions;
