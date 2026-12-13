import { useSyncExternalStore } from "../stubs/react.js";
const TICK_MS = 1e3;
let now = Date.now();
let timer;
const listeners = new Set();
const tick = () => {
	now = Date.now();
	listeners.forEach((listener) => listener());
};
// One interval for every subscriber, running only while at least one is mounted
const subscribe = (listener) => {
	listeners.add(listener);
	if (!timer) {
		now = Date.now();
		timer = setInterval(tick, TICK_MS);
	}
	return () => {
		listeners.delete(listener);
		if (listeners.size === 0 && timer) {
			clearInterval(timer);
			timer = undefined;
		}
	};
};
const subscribeNothing = () => () => undefined;
const getNow = () => now;
/** The current time, re-rendering every second while `enabled`; stale while disabled */
const useNow = (enabled = true) => {
	const value = useSyncExternalStore(enabled ? subscribe : subscribeNothing, getNow, getNow);
	// Fresh on the first render too, before the subscription has refreshed the shared value
	return enabled ? Math.max(value, Date.now() - TICK_MS) : value;
};
export default useNow;
