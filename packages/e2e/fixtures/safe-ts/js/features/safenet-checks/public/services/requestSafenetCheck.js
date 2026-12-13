import { apiSliceWithChainsConfig, chainsAdapter } from "../../../../@safe-global/store/gateway/index.js";
import { getHttpStatusFromError } from "../../../../@safe-global/utils/services/exceptions/utils.js";
import { delay } from "../../../../@safe-global/utils/utils/helpers.js";
import { cgwApi as safenetApi } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/safenet.js";
import { recordCheckRequest } from "../../../../@safe-global/store/safenet/safenetCheckSlice.js";
import { FEATURES, hasFeature } from "../../../../@safe-global/utils/utils/chains.js";
import { CONFIG_SERVICE_KEY } from "../../../../config/constants.js";
import { Errors, logError } from "../../../../services/exceptions/index.js";
import { getLocationSpaceId, isLegacySpaceId, parseSpaceId } from "../../../../hooks/useUrlSpaceId.js";
import { getStoreInstance } from "../../../../store/index.js";
import { MixpanelEventParams, SafenetNotSubmittedReason } from "../../../../services/analytics/mixpanel-events.js";
import { SAFENET_EVENTS } from "../../../../services/analytics/events/safenet.js";
import { trackEvent } from "../../../../services/analytics/index.js";
import { isAuthenticated } from "../../../../store/authSlice.js";
// The request is idempotent: CGW answers 202 for a check that is already queued
const RETRY_DELAYS_MS = [
	2e3,
	5e3,
	15e3
];
// Refusals, not faults: 402 plan lacks the entitlement, 403 Workspace refused, 501 chain off
const REFUSAL_STATUSES = [
	402,
	403,
	501
];
// RTK Query reports a request that never got a response as FETCH_ERROR
const isNetworkError = (error) => typeof error === "object" && error !== null && "status" in error && error.status === "FETCH_ERROR";
// CGW answers its daily limit with a JSON body; the ingress rate limiter answers with an HTML page
const hasJsonBody = (error) => typeof error === "object" && error !== null && "data" in error && typeof error.data === "object" && error.data !== null;
const REFUSAL_REASONS = {
	402: SafenetNotSubmittedReason.NO_ENTITLEMENT,
	403: SafenetNotSubmittedReason.WORKSPACE_REFUSED,
	429: SafenetNotSubmittedReason.DAILY_LIMIT,
	501: SafenetNotSubmittedReason.CHAIN_DISABLED
};
const notSubmittedReason = (error, failure) => {
	const status = failure === "refusal" ? getHttpStatusFromError(error) : undefined;
	return status !== undefined && REFUSAL_REASONS[status] || SafenetNotSubmittedReason.FAILED;
};
const classifyFailure = (error) => {
	const status = getHttpStatusFromError(error);
	if (status === undefined) return isNetworkError(error) ? "transient" : "fault";
	if (status === 429) return hasJsonBody(error) ? "refusal" : "transient";
	if (REFUSAL_STATUSES.includes(status)) return "refusal";
	return status === 408 || status >= 500 ? "transient" : "fault";
};
/** Retries transient failures; throws the last error when it is final or the retries run out. */
const sendWithRetry = async (send) => {
	for (let attempt = 0;; attempt++) {
		try {
			await send();
			return;
		} catch (error) {
			if (classifyFailure(error) !== "transient" || attempt >= RETRY_DELAYS_MS.length) throw error;
			await delay(RETRY_DELAYS_MS[attempt]);
		}
	}
};
// Reads the loaded chain config only; it never starts a fetch
const isEnabledOnChain = (state, chainId) => {
	const { data } = apiSliceWithChainsConfig.endpoints.getChainsConfigV2.select(CONFIG_SERVICE_KEY)(state);
	const chain = data ? chainsAdapter.getSelectors().selectById(data, chainId) : undefined;
	return chain !== undefined && hasFeature(chain, FEATURES.SAFENET_CHECKS);
};
// Only the first signature reports, so each eligible transaction gets one Submitted or one Not Submitted
const trackSubmission = ({ safeTxHash, isFirstSignature }, reason) => {
	if (!isFirstSignature) return;
	trackEvent(reason ? SAFENET_EVENTS.NOT_SUBMITTED : SAFENET_EVENTS.SUBMITTED, {
		[MixpanelEventParams.SAFE_TX_HASH]: safeTxHash,
		...reason && { [MixpanelEventParams.FAILURE_REASON]: reason }
	});
};
/**
* Asks CGW to start a check paid by the Workspace in the page URL.
* Never rejects: signing must not depend on it. Retries transient failures in the
* background, so callers must not await it.
*/
export const requestSafenetCheck = async ({ chainId, safeAddress, safeTxHash, isFirstSignature }) => {
	const submission = {
		safeTxHash,
		isFirstSignature
	};
	try {
		const store = getStoreInstance();
		const state = store.getState();
		if (!isEnabledOnChain(state, chainId)) return;
		const spaceId = parseSpaceId(getLocationSpaceId());
		// CGW accepts only a Workspace UUID in the route
		if (!spaceId || isLegacySpaceId(spaceId)) {
			trackSubmission(submission, SafenetNotSubmittedReason.NO_WORKSPACE);
			return;
		}
		if (!isAuthenticated(state)) {
			trackSubmission(submission, SafenetNotSubmittedReason.NOT_SIGNED_IN);
			return;
		}
		const { initiate } = safenetApi.endpoints.safenetChecksRequestCheckV1;
		const check = {
			spaceId,
			chainId,
			safeAddress,
			createSafenetCheckDto: { safeTxHash }
		};
		await sendWithRetry(() => store.dispatch(initiate(check)).unwrap());
		store.dispatch(recordCheckRequest({
			chainId,
			safeAddress,
			safeTxHash,
			requestedAtMs: Date.now()
		}));
		trackSubmission(submission);
	} catch (error) {
		const failure = classifyFailure(error);
		if (failure !== "refusal") logError(Errors._652, error);
		trackSubmission(submission, notSubmittedReason(error, failure));
	}
};
