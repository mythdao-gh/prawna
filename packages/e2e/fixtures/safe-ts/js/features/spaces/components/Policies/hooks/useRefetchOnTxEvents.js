import { useEffect } from "../../../../../stubs/react.js";
import { txSubscribe } from "../../../../../services/tx/txEvents.js";
/** RTK throws when refetching a skipped query, so the caller says when it may. */
export const useRefetchOnTxEvents = (events, refetch, enabled) => {
	useEffect(() => {
		if (!enabled) return;
		const unsubscribes = events.map((event) => txSubscribe(event, () => refetch()));
		return () => unsubscribes.forEach((unsubscribe) => unsubscribe());
	}, [
		events,
		refetch,
		enabled
	]);
};
