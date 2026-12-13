import { setTokenList } from "../../settingsSlice.js";
import { gatewayApi } from "./index.js";
import { hasPortfolioSummariesChain } from "./safeOverviews.js";
/** Overviews read the token list inside their query, not in their cache key: refetch them when it changes. */
export const safeOverviewsTokenListListener = (listenerMiddleware) => {
	listenerMiddleware.startListening({
		actionCreator: setTokenList,
		effect: (_action, listenerApi) => {
			if (!hasPortfolioSummariesChain(listenerApi.getState())) return;
			listenerApi.dispatch(gatewayApi.util.invalidateTags(["SafeOverviews"]));
		}
	});
};
