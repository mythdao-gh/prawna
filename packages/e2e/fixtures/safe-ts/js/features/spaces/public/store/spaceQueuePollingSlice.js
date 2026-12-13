import { createSlice } from "../../../../stubs/@reduxjs__toolkit.js";
import { cgwApi } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
const initialState = {};
const NOT_POLLED = {
	failures: 0,
	lastStartedAt: 0
};
const isBusyStatus = (status) => status === 429 || status >= 500;
/** A 429 or 5xx, or a request that never reached the gateway. A 401, 403 or 404 is an access problem, not load. */
const isServiceBusy = (error) => {
	if (!error) return false;
	if (typeof error.status === "number") return isBusyStatus(error.status);
	// A proxy's HTML 503 or plain-text 429 fails JSON parsing, so its status only survives here
	if (error.status === "PARSING_ERROR") return isBusyStatus(error.originalStatus);
	return error.status === "FETCH_ERROR" || error.status === "TIMEOUT_ERROR";
};
export const toSpaceQueueKey = (args) => JSON.stringify(args);
export const spaceQueuePollingSlice = createSlice({
	name: "spaceQueuePolling",
	initialState,
	reducers: {},
	extraReducers: (builder) => {
		const queueEndpoint = cgwApi?.endpoints?.spaceTransactionsGetTransactionQueueV1;
		// Tests that mock the spaces module leave no endpoint to watch.
		if (!queueEndpoint) return;
		builder.addMatcher(queueEndpoint.matchPending, (state, { meta }) => {
			const key = toSpaceQueueKey(meta.arg.originalArgs);
			state[key] = {
				...state[key] ?? NOT_POLLED,
				lastStartedAt: meta.startedTimeStamp
			};
		}).addMatcher(queueEndpoint.matchFulfilled, (state, { meta }) => {
			const key = toSpaceQueueKey(meta.arg.originalArgs);
			state[key] = {
				...state[key] ?? NOT_POLLED,
				failures: 0
			};
		}).addMatcher(queueEndpoint.matchRejected, (state, { meta, payload }) => {
			if (meta.condition || meta.aborted || !isServiceBusy(payload)) return;
			const key = toSpaceQueueKey(meta.arg.originalArgs);
			const polling = state[key] ?? NOT_POLLED;
			state[key] = {
				...polling,
				failures: polling.failures + 1
			};
		});
	}
});
export const selectSpaceQueuePolling = (state, queueKey) => state[spaceQueuePollingSlice.name][queueKey] ?? NOT_POLLED;
