import { isRejectedWithValue } from "../stubs/@reduxjs__toolkit.js";
import { cgwClient } from "../@safe-global/store/gateway/cgwClient.js";
import { getHttpStatusFromError } from "../@safe-global/utils/services/exceptions/utils.js";
import { Errors, logError } from "../services/exceptions/index.js";
import { isAuthenticated, selectCfSafeSynced, selectIsStoreHydrated } from "./authSlice.js";
import { makeLoadableSlice } from "./common.js";
const { slice, selector } = makeLoadableSlice("safeInfo", undefined);
export const safeInfoSlice = slice;
export const selectSafeInfo = selector;
const isSafeInfoRejected = (action) => isRejectedWithValue(action) && action.type.startsWith(`${cgwClient.reducerPath}/`) && action.meta.arg?.endpointName === "safesGetSafeV1";
export const safeInfoListener = (listenerMiddleware) => {
	listenerMiddleware.startListening({
		predicate: isSafeInfoRejected,
		effect: (action, listenerApi) => {
			const state = listenerApi.getState();
			const { chainId, safeAddress } = action.meta.arg.originalArgs;
			// A counterfactual Safe is not known to CGW yet, so its 404 is the expected answer.
			if (state.undeployedSafes?.[chainId]?.[safeAddress]) return;
			// Until the counterfactual sync settles, a 404 may still turn out to be a counterfactual Safe.
			const awaitingCfSync = !selectIsStoreHydrated(state) || isAuthenticated(state) && !selectCfSafeSynced(state);
			if (awaitingCfSync && getHttpStatusFromError(action.payload) === 404) return;
			logError(Errors._600, action.payload);
		}
	});
};
