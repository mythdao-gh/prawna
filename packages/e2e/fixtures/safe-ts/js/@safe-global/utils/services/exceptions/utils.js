// EIP-1193 and JSON-RPC codes are safe integers, which cannot hold a secret; any other code could
const safeIntegerCode = (thrown) => {
	if (typeof thrown !== "object" || thrown === null || Array.isArray(thrown)) return undefined;
	const { code } = thrown;
	return typeof code === "number" && Number.isSafeInteger(code) ? code : undefined;
};
const isFetchBaseQueryError = (error) => {
	return typeof error === "object" && error !== null && "status" in error && (typeof error.status === "number" || typeof error.status === "string");
};
/** A response body that is an error page (HTML/XML) rather than a message. */
const isMarkup = (body) => /^\s*</.test(body);
export const asError = (thrown) => {
	if (thrown instanceof Error) {
		return thrown;
	}
	// Handle RTK Query FetchBaseQueryError - preserve status for downstream consumers
	// like isUnauthorized() checks in the spaces feature
	if (isFetchBaseQueryError(thrown)) {
		let errorMessage;
		// An unparsable body means RTK Query could not read the response as JSON —
		// typically a gateway answering a 5xx with an HTML error page. That body
		// must never become the error message: it is rendered verbatim in error
		// details. Keep the real HTTP status (RTK Query parks it in
		// `originalStatus`) so the UI can map it to agreed copy instead.
		const originalStatus = thrown.originalStatus;
		if (thrown.status === "PARSING_ERROR" && isHttpStatus(originalStatus)) {
			const parsingError = new Error(`Request failed with status ${originalStatus}`);
			parsingError.status = originalStatus;
			return parsingError;
		}
		// Extract message from the error
		if (typeof thrown.data === "object" && thrown.data !== null && "message" in thrown.data) {
			errorMessage = String(thrown.data.message);
		} else if (typeof thrown.data === "string" && !isMarkup(thrown.data)) {
			errorMessage = thrown.data;
		} else if (typeof thrown.data === "string") {
			// Markup body (an error page) — same reasoning as above.
			errorMessage = `Request failed with status ${String(thrown.status)}`;
		} else if (typeof thrown.status === "string") {
			// For string error codes like 'FETCH_ERROR', 'PARSING_ERROR', use the status as message
			errorMessage = thrown.status;
			if ("error" in thrown) {
				errorMessage = `${thrown.status}: ${String(thrown.error)}`;
			}
		} else {
			errorMessage = `HTTP Error ${thrown.status}`;
		}
		const error = new Error(errorMessage);
		error.status = thrown.status;
		return error;
	}
	let message;
	if (typeof thrown === "string") {
		message = thrown;
	} else if (typeof thrown === "number" || typeof thrown === "boolean") {
		message = String(thrown);
	} else {
		// For objects, arrays, or other complex types, only log the type
		// Never serialize them as they could contain sensitive data
		message = `Non-Error object of type: ${typeof thrown}${Array.isArray(thrown) ? " (array)" : ""}`;
	}
	const code = safeIntegerCode(thrown);
	if (code === undefined) {
		return new Error(message);
	}
	const error = new Error(`${message} (code ${code})`);
	error.code = code;
	return error;
};
/** CGW SDK errors flatten the HTTP status into the message: "CGW error - 422: ..." */
const CGW_STATUS_RE = /\bCGW error - ([1-5]\d{2}):/;
const isHttpStatus = (value) => typeof value === "number" && value >= 100 && value <= 599;
/**
* Extracts the HTTP status of a failed request from an unknown thrown value,
* checking structural fields first (RTK Query / `asError` set `status`, the
* CGW SDK's `ErrorResponse` uses `statusCode`, RTK Query parks the real status
* of an unparsable response in `originalStatus`) and falling back to the CGW
* SDK message format. Returns `undefined` when no plausible HTTP status is
* found, so non-HTTP numbers (e.g. CGW internal codes) are never misreported.
*/
export const getHttpStatusFromError = (thrown) => {
	if (typeof thrown === "object" && thrown !== null) {
		const { status, statusCode, originalStatus } = thrown;
		if (isHttpStatus(status)) return status;
		if (isHttpStatus(statusCode)) return statusCode;
		if (isHttpStatus(originalStatus)) return originalStatus;
	}
	if (thrown instanceof Error) {
		const match = thrown.message.match(CGW_STATUS_RE);
		if (match) return Number(match[1]);
	}
	return undefined;
};
