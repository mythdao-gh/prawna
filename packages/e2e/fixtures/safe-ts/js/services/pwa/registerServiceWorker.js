import { Workbox } from "../../stubs/workbox-window.js";
import { logger } from "../observability/index.js";
const SERVICE_WORKER_URL = "/sw.js";
let hasAttemptedRegistration = false;
/**
* Registers the PWA service worker that `scripts/build-service-worker.mjs` emits.
* workbox-window neither validates what `register()` resolved with (in-app WebViews
* return a stub with no `addEventListener`) nor catches a rejection (`AbortError` when
* `sw.js` is briefly unreachable), so failures are caught and logged here. See WA-2949.
*/
export const registerServiceWorker = async () => {
	if (hasAttemptedRegistration) return;
	hasAttemptedRegistration = true;
	// Only production builds emit sw.js; `next dev` and E2E builds have no worker to register.
	if (process.env.NEXT_PUBLIC_SERVICE_WORKER_ENABLED !== "true") return;
	if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
	if (typeof window === "undefined" || typeof caches === "undefined") return;
	try {
		await new Workbox(window.location.origin + SERVICE_WORKER_URL, { scope: "/" }).register();
	} catch (error) {
		logger.info("Service worker registration failed", { error: error instanceof Error ? error.message : String(error) });
	}
};
/** Test-only: resets the idempotency guard between unit tests. */
export const __resetRegisterServiceWorkerForTests = () => {
	hasAttemptedRegistration = false;
};
