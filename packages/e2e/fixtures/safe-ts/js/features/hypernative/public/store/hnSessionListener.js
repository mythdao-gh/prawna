import { isAnyOf } from "../../../../stubs/@reduxjs__toolkit.js";
import { hypernativeApi } from "../../../../@safe-global/store/hypernative/hypernativeApi.js";
import { isHypernativeReconnectRequiredError } from "../../../../@safe-global/store/hypernative/hypernativeApi.dto.js";
import { clearAuthCookie, getAuthCookieAuthorization, getAuthCookieData, getUsableRefreshToken } from "../../store/cookieStorage.js";
import { refreshAuthToken } from "../../services/tokenRefresh.js";
import { HYPERNATIVE_OAUTH_CONFIG } from "../services/oauth.js";
import { clearAssessments } from "./hnQueueAssessmentsSlice.js";
import { hnSessionRejected } from "./hnSessionSlice.js";
const { assessTransaction, assessMessage, getBatchAssessments, exchangeToken } = hypernativeApi.endpoints;
const isRejectedAssessment = isAnyOf(assessTransaction.matchRejected, assessMessage.matchRejected, getBatchAssessments.matchRejected);
const refreshRejectedSession = async (exchange) => {
	const data = getAuthCookieData();
	const refreshToken = data ? getUsableRefreshToken(data) : undefined;
	return refreshToken ? refreshAuthToken(refreshToken, exchange) : "unusable";
};
// 1038 also covers an expired token or a bad signature, so only a 1038 right after a refresh is final
let recoveredAuthorization;
// Keep one function: every makeStore() registers the listeners again, and RTK skips an effect it already has
const handleRejectedAssessment = async (action, listenerApi) => {
	if (!isRejectedAssessment(action) || !isHypernativeReconnectRequiredError(action.payload)) {
		return;
	}
	const rejectedAuthorization = action.meta.arg.originalArgs.authToken;
	if (rejectedAuthorization !== getAuthCookieAuthorization()) {
		return;
	}
	if (rejectedAuthorization !== recoveredAuthorization) {
		const outcome = await refreshRejectedSession((refreshToken) => listenerApi.dispatch(exchangeToken.initiate({
			grant_type: "refresh_token",
			client_id: HYPERNATIVE_OAUTH_CONFIG.clientId,
			refresh_token: refreshToken
		})).unwrap());
		if (outcome === "refreshed") {
			recoveredAuthorization = getAuthCookieAuthorization();
			listenerApi.dispatch(clearAssessments());
			return;
		}
		if (outcome === "superseded" || outcome === "transient") {
			return;
		}
	}
	clearAuthCookie();
	listenerApi.dispatch(hnSessionRejected(rejectedAuthorization));
};
export const hnSessionListener = (listenerMiddleware) => {
	listenerMiddleware.startListening({
		matcher: isRejectedAssessment,
		effect: handleRejectedAssessment
	});
};
