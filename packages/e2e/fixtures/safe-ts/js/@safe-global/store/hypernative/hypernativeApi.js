import { createApi, fetchBaseQuery, retry } from "../../../stubs/@reduxjs__toolkit__query.js";
import { HYPERNATIVE_API_BASE_URL } from "../../utils/config/constants.js";
const TRANSIENT_CLIENT_ERROR_STATUSES = new Set([408, 429]);
const isNonRetryableClientError = (error) => {
	const status = error.status === "PARSING_ERROR" ? error.originalStatus : error.status;
	return typeof status === "number" && status >= 400 && status < 500 && !TRANSIENT_CLIENT_ERROR_STATUSES.has(status);
};
const rawBaseQuery = fetchBaseQuery({ baseUrl: HYPERNATIVE_API_BASE_URL });
const failFastOnClientError = async (args, api, extraOptions) => {
	const result = await rawBaseQuery(args, api, extraOptions);
	if (result.error && isNonRetryableClientError(result.error)) {
		retry.fail(result.error, result.meta);
	}
	return result;
};
export const hypernativeApi = createApi({
	reducerPath: "hypernativeApi",
	baseQuery: retry(failFastOnClientError, { maxRetries: 2 }),
	endpoints: (build) => ({
		exchangeToken: build.mutation({
			query: (request) => ({
				url: "/oauth/token",
				method: "POST",
				body: request,
				headers: {
					"Content-Type": "application/json",
					Accept: "application/json"
				}
			}),
			transformResponse: (response) => response.data,
			transformErrorResponse: (response) => response.data,
			// Both grants are single-use, so a silent retry can revoke the whole refresh chain
			extraOptions: { maxRetries: 0 }
		}),
		assessTransaction: build.query({
			query: ({ authToken, ...request }) => ({
				url: "/safe/transaction/assessment",
				method: "POST",
				body: request,
				headers: {
					"Content-Type": "application/json",
					Accept: "application/json",
					Authorization: authToken
				}
			}),
			transformResponse: (response) => response.data,
			transformErrorResponse: (response) => response.data,
			keepUnusedDataFor: 0
		}),
		getBatchAssessments: build.mutation({
			query: ({ authToken, ...request }) => ({
				url: "/safe/assessments",
				method: "POST",
				body: request,
				headers: {
					"Content-Type": "application/json",
					Accept: "application/json",
					Authorization: authToken
				}
			}),
			transformResponse: (response) => response.data,
			transformErrorResponse: (response) => response.data
		}),
		assessMessage: build.query({
			query: ({ authToken, ...request }) => ({
				url: "/safe/eip712/assessment",
				method: "POST",
				body: request,
				headers: {
					"Content-Type": "application/json",
					Accept: "application/json",
					Authorization: authToken
				}
			}),
			transformResponse: (response) => response.data,
			transformErrorResponse: (response) => response.data,
			keepUnusedDataFor: 0
		})
	})
});
