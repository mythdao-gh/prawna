import { NoOpProvider } from "./providers/noop.js";
import { DatadogProvider, isDatadogEnabled } from "./providers/datadog.js";
export const createObservabilityProvider = () => {
	if (isDatadogEnabled) {
		return new DatadogProvider();
	}
	return new NoOpProvider();
};
