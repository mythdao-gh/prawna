import { cgwApi as billingApi } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/billing.js";
import { refreshSpaceEntitlements } from "../../../../services/entitlements/refreshSpaceEntitlements.js";
export const PLAN_SYNC_INTERVAL_MS = 3e3;
export const PLAN_SYNC_TIMEOUT_MS = 6e4;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** The CGW updates entitlements and offers only on the billing webhook, so poll until they name the new plan. */
export const syncPlanChange = async (dispatch, spaceId, planId, { intervalMs = PLAN_SYNC_INTERVAL_MS, timeoutMs = PLAN_SYNC_TIMEOUT_MS } = {}) => {
	const deadline = Date.now() + timeoutMs;
	for (;;) {
		const { data } = await refreshSpaceEntitlements(dispatch, spaceId);
		if (data?.plan?.id === planId) {
			dispatch(billingApi.util.invalidateTags(["billing"]));
			return true;
		}
		if (Date.now() >= deadline) return false;
		await sleep(intervalMs);
	}
};
