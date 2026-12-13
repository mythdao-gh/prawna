import { createApi, fetchBaseQuery } from "../../../stubs/@reduxjs__toolkit__query.js";
import { REHYDRATE } from "../../../stubs/redux-persist.js";
// Export these route patterns for use in platform-specific code
export const CREDENTIAL_ROUTES = [
	/\/v1\/users/,
	/\/v1\/spaces/,
	/\/v1\/billing/,
	/\/v1\/surveys/,
	/\/v1\/auth/,
	/\/v2\/register\/notifications$/,
	/\/v2\/chains\/[^/]+\/notifications\/devices/
];
const IS_BEHIND_IAP = process.env.NEXT_PUBLIC_IS_BEHIND_IAP === "true";
const SUBSCRIPTIONS_ROUTE = /^\/v1\/billing\/spaces\/[^/]+\/subscriptions(\?.*)?$/;
export function isCredentialRoute(url) {
	return IS_BEHIND_IAP || CREDENTIAL_ROUTES.some((route) => url.match(route));
}
let baseUrl = null;
export const setBaseUrl = (url) => {
	baseUrl = url;
};
export const getBaseUrl = () => {
	return baseUrl;
};
// Default implementation (does nothing)
let customPrepareHeaders = (headers) => headers;
// Setter for the custom hook
export const setPrepareHeadersHook = (hook) => {
	customPrepareHeaders = hook;
};
// Default implementation (does nothing)
let customHandleResponse = () => {};
// Setter for the custom hook
export const setHandleResponseHook = (hook) => {
	customHandleResponse = hook;
};
let customRecoverError = async () => false;
export const setRecoverErrorHook = (hook) => {
	customRecoverError = hook;
};
export const rawBaseQuery = fetchBaseQuery({
	baseUrl: "/",
	headers: { Accept: "application/json" },
	prepareHeaders: async (headers, api) => {
		// Extract URL from API arguments
		let url = "";
		if (typeof api.endpoint === "string") {
			url = api.endpoint;
		}
		if (api.arg) {
			// Handle both string and object arg types
			if (typeof api.arg === "string") {
				url = api.arg;
			} else if (typeof api.arg === "object" && "url" in api.arg) {
				url = api.arg.url;
			}
		}
		// Apply platform-specific header customization
		return customPrepareHeaders(headers, url, api.endpoint);
	}
});
// An interpolated path param that resolved to '', e.g. `/v1/chains//safes//messages`.
export const hasEmptyPathSegment = (url) => url.split("?")[0].split("/").slice(1).some((segment) => segment === "");
export const dynamicBaseQuery = async (args, api, extraOptions) => {
	const resolvedBaseUrl = getBaseUrl();
	if (!resolvedBaseUrl) {
		throw new Error("baseUrl not set. Call setBaseUrl before using the cgwClient");
	}
	const urlEnd = typeof args === "string" ? args : args.url;
	if (hasEmptyPathSegment(urlEnd)) {
		return { error: {
			status: "CUSTOM_ERROR",
			error: `Refusing to request ${urlEnd}: a path parameter is empty`
		} };
	}
	const adjustedUrl = `${resolvedBaseUrl}${urlEnd}`;
	// Check for credential override in extraOptions (this is where RTK Query passes the options)
	const forceOmitCredentials = extraOptions && typeof extraOptions === "object" && "forceOmitCredentials" in extraOptions ? extraOptions.forceOmitCredentials : false;
	const shouldIncludeCredentials = !forceOmitCredentials && isCredentialRoute(urlEnd);
	const adjustedArgs = {
		...typeof args === "string" ? { method: "GET" } : args,
		url: adjustedUrl,
		credentials: shouldIncludeCredentials ? "include" : "omit"
	};
	const send = async () => {
		const result = await rawBaseQuery(adjustedArgs, api, extraOptions);
		// Apply platform-specific response handling
		if (result.meta?.response) {
			await customHandleResponse(result.meta.response, urlEnd);
		}
		return result;
	};
	let response = await send();
	if (response.error && await customRecoverError(response.error)) {
		response = await send();
	}
	if (response.error?.status === 404 && SUBSCRIPTIONS_ROUTE.test(urlEnd)) {
		return {
			data: [],
			meta: response.meta
		};
	}
	return response;
};
export const cgwClient = createApi({
	baseQuery: dynamicBaseQuery,
	endpoints: () => ({}),
	extractRehydrationInfo: (action, { reducerPath }) => {
		if (action.type === REHYDRATE && action.payload) {
			// Use type assertion to tell TypeScript the expected structure
			const payload = action.payload;
			if (payload[reducerPath] && "api" in payload[reducerPath]) {
				return payload[reducerPath].api;
			}
		}
		return undefined;
	}
});
