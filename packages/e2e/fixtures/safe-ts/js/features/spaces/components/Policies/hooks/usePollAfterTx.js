import { useEffect, useState } from "../../../../../stubs/react.js";
import { txSubscribe } from "../../../../../services/tx/txEvents.js";
export const POLL_AFTER_TX_MS = 2 * 6e4;
/** CGW caches what the policy indexer reports, and the indexer trails the chain, so one refetch can come back stale. */
export const usePollAfterTx = (events, enabled) => {
	const [isPolling, setIsPolling] = useState(false);
	useEffect(() => {
		if (!enabled) return;
		let timeout;
		const unsubscribes = events.map((event) => txSubscribe(event, () => {
			setIsPolling(true);
			clearTimeout(timeout);
			timeout = setTimeout(() => setIsPolling(false), POLL_AFTER_TX_MS);
		}));
		return () => {
			unsubscribes.forEach((unsubscribe) => unsubscribe());
			clearTimeout(timeout);
		};
	}, [events, enabled]);
	return isPolling;
};
