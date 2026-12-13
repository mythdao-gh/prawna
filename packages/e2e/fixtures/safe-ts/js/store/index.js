import { configureStore, combineReducers, createListenerMiddleware } from "../stubs/@reduxjs__toolkit.js";
import { useDispatch, useSelector } from "../stubs/react-redux.js";
import { useEffect } from "../stubs/react.js";
import merge from "../stubs/lodash.js";
import { APP_ENV, IS_PRODUCTION, CONFIG_SERVICE_KEY } from "../config/constants.js";
import { getPreloadedState, persistState } from "./persistStore.js";
import { broadcastState, listenToBroadcast } from "./broadcast.js";
import { cookiesAndTermsSlice, cookiesAndTermsInitialState } from "./cookiesAndTermsSlice.js";
import { safeMessagesListener } from "./safeMessagesSlice.js";
import { safeInfoListener } from "./safeInfoSlice.js";
import { swapOrderListener, swapOrderStatusListener } from "./swapOrderSlice.js";
import { txHistoryListener } from "./txHistorySlice.js";
import { txQueueListener } from "./txQueueSlice.js";
import { authListener } from "./authSlice.js";
import { counterfactualSyncListener } from "../features/counterfactual/public/store/counterfactualSyncListener.js";
import { addressBookListener } from "./addressBookSlice.js";
import { spaceSafesEntitlementsListener } from "../features/spaces/public/store/spaceSafesEntitlementsListener.js";
import { planChangeSyncListener } from "../features/spaces/public/store/planChangeSyncListener.js";
import { checkoutTrackingListener } from "../features/spaces/public/store/checkoutTrackingListener.js";
import { workspaceNotesListener } from "../features/tx-notes/public/store/workspaceNotesListener.js";
import { workspaceTrackingListener } from "../features/spaces/public/store/workspaceTrackingListener.js";
import { spaceSafesCacheListener } from "../features/spaces/public/store/spaceSafesCacheListener.js";
import { addressBookTagsCacheListener } from "../features/spaces/public/store/addressBookTagsCacheListener.js";
import { trialReminderListener } from "../features/spaces/public/store/trialReminder.js";
import { hnSessionListener } from "../features/hypernative/public/store/hnSessionListener.js";
import { workspaceDraftExpiryListener } from "../features/spaces/public/store/workspaceDraftExpiryListener.js";
import { workspaceDraftCompletionListener } from "../features/spaces/public/store/workspaceDraftCompletionListener.js";
import * as slices from "./slices.js";
import * as hydrate from "./useHydrateStore.js";
import { HYDRATE_ACTION } from "./hydrateAction.js";
import { ofacApi } from "./api/ofac.js";
import { safePassApi } from "./api/safePass.js";
import { beamerApi } from "./api/beamer.js";
import { hypernativeApi } from "../@safe-global/store/hypernative/hypernativeApi.js";
import { safenetCheckApi } from "../@safe-global/store/safenet/safenetCheckApi.js";
import { safenetCheckSlice } from "../@safe-global/store/safenet/safenetCheckSlice.js";
import { version as termsVersion } from "../markdown/terms/version.js";
import { cgwClient, setBaseUrl } from "../@safe-global/store/gateway/cgwClient.js";
import { GATEWAY_URL } from "../config/gateway.js";
import { setupListeners } from "../stubs/@reduxjs__toolkit__query.js";
import { migrateBatchTxs } from "../services/ls-migration/batch.js";
import { apiSliceWithChainsConfig } from "../@safe-global/store/gateway/index.js";
import { cgwErrorAlert } from "./middleware/cgwErrorAlert.js";
import { safeOverviewsTokenListListener } from "./api/gateway/safeOverviewsTokenListListener.js";
import { forbiddenSessionListener } from "../services/sessionExpiry/forbiddenSessionListener.js";
import { spaceQueueReconciliationListener } from "../features/spaces/public/store/spaceQueueReconciliationListener.js";
import { spendingLimitsRefreshListener } from "../features/spending-limits/public/store/spendingLimitsRefreshListener.js";
const rootReducer = combineReducers({
	[slices.safeInfoSlice.name]: slices.safeInfoSlice.reducer,
	[slices.sessionSlice.name]: slices.sessionSlice.reducer,
	[slices.txHistorySlice.name]: slices.txHistorySlice.reducer,
	[slices.txQueueSlice.name]: slices.txQueueSlice.reducer,
	[slices.swapOrderSlice.name]: slices.swapOrderSlice.reducer,
	[slices.addressBookSlice.name]: slices.addressBookSlice.reducer,
	[slices.notificationsSlice.name]: slices.notificationsSlice.reducer,
	[slices.pendingTxsSlice.name]: slices.pendingTxsSlice.reducer,
	[slices.addedSafesSlice.name]: slices.addedSafesSlice.reducer,
	[slices.settingsSlice.name]: slices.settingsSlice.reducer,
	[slices.cookiesAndTermsSlice.name]: slices.cookiesAndTermsSlice.reducer,
	[slices.popupSlice.name]: slices.popupSlice.reducer,
	[slices.safeAppsSlice.name]: slices.safeAppsSlice.reducer,
	[slices.pendingSafeMessagesSlice.name]: slices.pendingSafeMessagesSlice.reducer,
	[slices.batchSlice.name]: slices.batchSlice.reducer,
	[slices.undeployedSafesSlice.name]: slices.undeployedSafesSlice.reducer,
	[slices.pendingCfDeletesSlice.name]: slices.pendingCfDeletesSlice.reducer,
	[slices.swapParamsSlice.name]: slices.swapParamsSlice.reducer,
	[slices.visitedSafesSlice.name]: slices.visitedSafesSlice.reducer,
	[slices.orderByPreferenceSlice.name]: slices.orderByPreferenceSlice.reducer,
	[slices.hnStateSlice.name]: slices.hnStateSlice.reducer,
	[slices.hnQueueAssessmentsSlice.name]: slices.hnQueueAssessmentsSlice.reducer,
	[slices.hnSessionSlice.name]: slices.hnSessionSlice.reducer,
	[slices.calendlySlice.name]: slices.calendlySlice.reducer,
	[slices.globalSearchSlice.name]: slices.globalSearchSlice.reducer,
	[slices.safeActionsModalSlice.name]: slices.safeActionsModalSlice.reducer,
	[slices.spaceNavigationSlice.name]: slices.spaceNavigationSlice.reducer,
	[slices.spaceQueueViewSlice.name]: slices.spaceQueueViewSlice.reducer,
	[slices.spaceQueuePollingSlice.name]: slices.spaceQueuePollingSlice.reducer,
	[slices.workspaceDraftSlice.name]: slices.workspaceDraftSlice.reducer,
	[slices.workspaceWizardSlice.name]: slices.workspaceWizardSlice.reducer,
	[slices.feePaymentSourcePreferenceSlice.name]: slices.feePaymentSourcePreferenceSlice.reducer,
	[slices.featureFlagOverridesSlice.name]: slices.featureFlagOverridesSlice.reducer,
	// Deliberately absent from `persistedSlices`: a restored dialog would wait for a request that is gone.
	[slices.stepUpSlice.name]: slices.stepUpSlice.reducer,
	[ofacApi.reducerPath]: ofacApi.reducer,
	[safePassApi.reducerPath]: safePassApi.reducer,
	[beamerApi.reducerPath]: beamerApi.reducer,
	[hypernativeApi.reducerPath]: hypernativeApi.reducer,
	[safenetCheckSlice.name]: safenetCheckSlice.reducer,
	[safenetCheckApi.reducerPath]: safenetCheckApi.reducer,
	[slices.gatewayApi.reducerPath]: slices.gatewayApi.reducer,
	[cgwClient.reducerPath]: cgwClient.reducer,
	[slices.authSlice.reducerPath]: slices.authSlice.reducer
});
const persistedSlices = [
	slices.sessionSlice.name,
	slices.addressBookSlice.name,
	slices.pendingTxsSlice.name,
	slices.addedSafesSlice.name,
	slices.settingsSlice.name,
	slices.cookiesAndTermsSlice.name,
	slices.safeAppsSlice.name,
	slices.pendingSafeMessagesSlice.name,
	slices.batchSlice.name,
	slices.undeployedSafesSlice.name,
	slices.pendingCfDeletesSlice.name,
	slices.swapParamsSlice.name,
	slices.swapOrderSlice.name,
	slices.visitedSafesSlice.name,
	slices.orderByPreferenceSlice.name,
	slices.authSlice.name,
	slices.hnStateSlice.name,
	slices.feePaymentSourcePreferenceSlice.name,
	slices.featureFlagOverridesSlice.name,
	slices.workspaceDraftSlice.name,
	slices.spaceQueueViewSlice.name
];
export const getPersistedState = () => {
	return getPreloadedState(persistedSlices);
};
export const listenerMiddlewareInstance = createListenerMiddleware();
const middleware = [
	cgwErrorAlert,
	persistState(persistedSlices),
	broadcastState(persistedSlices),
	listenerMiddlewareInstance.middleware,
	ofacApi.middleware,
	safePassApi.middleware,
	beamerApi.middleware,
	hypernativeApi.middleware,
	safenetCheckApi.middleware,
	slices.gatewayApi.middleware
];
const listeners = [
	safeMessagesListener,
	safeInfoListener,
	txHistoryListener,
	txQueueListener,
	swapOrderListener,
	swapOrderStatusListener,
	authListener,
	counterfactualSyncListener,
	addressBookListener,
	spaceSafesEntitlementsListener,
	planChangeSyncListener,
	checkoutTrackingListener,
	workspaceTrackingListener,
	workspaceNotesListener,
	spaceSafesCacheListener,
	addressBookTagsCacheListener,
	trialReminderListener,
	workspaceDraftExpiryListener,
	workspaceDraftCompletionListener,
	forbiddenSessionListener,
	spaceQueueReconciliationListener,
	hnSessionListener,
	safeOverviewsTokenListListener,
	spendingLimitsRefreshListener
];
export const _hydrationReducer = (state, action) => {
	if (action.type === HYDRATE_ACTION) {
		/**
		* When changing the schema of a Redux slice, previously stored data in LS might become incompatible.
		* To avoid this, we should always migrate the data on a case-by-case basis in the corresponding slice.
		* However, as a catch-all measure, we attempt to merge the stored data with the initial Redux state,
		* so that any newly added properties in the initial state are preserved, and existing properties are taken from the LS.
		*
		* @see https://lodash.com/docs/4.17.15#merge
		*/
		const nextState = merge({}, state, action.payload);
		// Check if termsVersion matches
		if (nextState[cookiesAndTermsSlice.name] && nextState[cookiesAndTermsSlice.name].termsVersion !== termsVersion) {
			// Reset consent
			nextState[cookiesAndTermsSlice.name] = { ...cookiesAndTermsInitialState };
		}
		// Migrate batchSlice txDetails to txData
		if (nextState[slices.batchSlice.name]) {
			nextState[slices.batchSlice.name] = migrateBatchTxs(nextState[slices.batchSlice.name]);
		}
		// One-time reset to the new default order (WA-2567 made "Name" / A→Z the default).
		// Guarded on the slice being present so it only touches a real store, not synthetic state.
		const orderByState = nextState[slices.orderByPreferenceSlice.name];
		if (orderByState && orderByState.resetVersion !== slices.ORDER_BY_RESET_VERSION) {
			nextState[slices.orderByPreferenceSlice.name] = {
				orderBy: slices.OrderByOption.NAME,
				resetVersion: slices.ORDER_BY_RESET_VERSION,
				// Only the default sort direction is reset — the user's custom drag order is preserved.
				manualOrder: orderByState.manualOrder ?? {}
			};
		}
		// A saved queue view field that is no longer valid falls back to its default, field by field
		if (nextState[slices.spaceQueueViewSlice.name]) {
			nextState[slices.spaceQueueViewSlice.name] = slices.migrateSpaceQueueView(nextState[slices.spaceQueueViewSlice.name]);
		}
		// Mark the store as hydrated so guards wait for persisted auth state.
		// Reset cfSafeSynced so consumers wait for a fresh backend sync each page load.
		// Reset isOidcLoginPending to avoid stale state from a previous session.
		nextState.auth = {
			...nextState.auth,
			isStoreHydrated: true,
			cfSafeSynced: false,
			isOidcLoginPending: false,
			isSessionCheckPending: false
		};
		return nextState;
	}
	return rootReducer(state, action);
};
export const makeStore = (initialState) => {
	setBaseUrl(GATEWAY_URL);
	const store = configureStore({
		reducer: _hydrationReducer,
		middleware: (getDefaultMiddleware) => {
			listeners.forEach((listener) => listener(listenerMiddlewareInstance));
			// Parallel Jest workers push the check past its 32 ms timing warning; the mutation check itself stays on
			const immutableCheck = APP_ENV === "test" ? { warnAfter: 1e3 } : true;
			return getDefaultMiddleware({
				serializableCheck: false,
				immutableCheck
			}).concat(cgwClient.middleware).concat(middleware);
		},
		devTools: !IS_PRODUCTION,
		preloadedState: initialState
	});
	listenToBroadcast(store);
	setupListeners(store.dispatch);
	return store;
};
export const useAppDispatch = () => useDispatch();
export const useAppSelector = useSelector;
export const useHydrateStore = hydrate.useHydrateStore;
// Store instance for imperative usage outside of React components
// This is initialized in _app.tsx and should be used for non-component contexts
let _store = null;
export const setStoreInstance = (store) => {
	_store = store;
};
export const getStoreInstance = () => {
	if (!_store) {
		throw new Error("Store not initialized. Ensure _app.tsx has called setStoreInstance.");
	}
	return _store;
};
/**
* Kick off the runtime chains fetch at app root so chain config is available
* even on routes that have no other useChains() consumer.
*/
export const useInitChains = () => {
	const dispatch = useAppDispatch();
	useEffect(() => {
		const result = dispatch(apiSliceWithChainsConfig.endpoints.getChainsConfigV2.initiate(CONFIG_SERVICE_KEY));
		return result.unsubscribe;
	}, [dispatch]);
};
