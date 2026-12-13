import { useSyncExternalStore } from "../../../../../stubs/react.js";
export const POLICIES_CLOCK_TICK_MS = 3e4;
const JOIN_REFRESH_MS = 1e3;
let now = Date.now();
let timer;
const listeners = new Set();
const tick = () => {
	now = Date.now();
	listeners.forEach((listener) => listener());
};
const subscribe = (listener) => {
	listeners.add(listener);
	if (!timer) {
		now = Date.now();
		timer = setInterval(tick, POLICIES_CLOCK_TICK_MS);
	} else if (Math.abs(Date.now() - now) >= JOIN_REFRESH_MS) {
		// A reader that joins between ticks, such as a panel being opened, moves every reader to the current time
		tick();
	}
	return () => {
		listeners.delete(listener);
		if (listeners.size === 0 && timer) {
			clearInterval(timer);
			timer = undefined;
		}
	};
};
const getNow = () => {
	// Stopped while nothing reads it, so the first reader after a pause would see an old time.
	if (!timer && Math.abs(Date.now() - now) >= POLICIES_CLOCK_TICK_MS) now = Date.now();
	return now;
};
/** One clock for the table and the panels, so a status bound to a time turns in both at the same tick. */
export const usePoliciesClock = () => useSyncExternalStore(subscribe, getNow, getNow);
