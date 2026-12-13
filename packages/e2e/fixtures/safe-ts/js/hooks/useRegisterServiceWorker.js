import { useEffect } from "../stubs/react.js";
import { registerServiceWorker } from "../services/pwa/registerServiceWorker.js";
/** Registers the PWA service worker once on mount. See `registerServiceWorker`. */
export const useRegisterServiceWorker = () => {
	useEffect(() => {
		registerServiceWorker();
	}, []);
};
