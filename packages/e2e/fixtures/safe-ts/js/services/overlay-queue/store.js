import { OVERLAY_KINDS } from "./kinds.js";
const rank = ({ kind }) => OVERLAY_KINDS.indexOf(kind);
const comesBefore = (a, b) => rank(a) === rank(b) ? a.arrival < b.arrival : rank(a) < rank(b);
/**
* The overlay that has the screen: the acknowledged one while it stays due, otherwise the due overlay of the most
* important kind, the earliest arrival first.
*/
export const pickShown = (due, acknowledged) => {
	if (acknowledged !== null && due.has(acknowledged)) return acknowledged;
	let shown;
	for (const entry of due) {
		if (!shown || comesBefore(entry[1], shown[1])) shown = entry;
	}
	return shown?.[0] ?? null;
};
const due = new Map();
// The overlay that rendered as shown; a more important kind that becomes due later waits for it.
let acknowledged = null;
let arrivals = 0;
const listeners = new Set();
const notify = () => listeners.forEach((listener) => listener());
export const subscribe = (listener) => {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
};
export const getShown = () => pickShown(due, acknowledged);
export const setDue = (key, kind) => {
	if (due.has(key)) return;
	due.set(key, {
		kind,
		arrival: arrivals++
	});
	notify();
};
export const clearDue = (key) => {
	if (!due.delete(key)) return;
	if (acknowledged === key) acknowledged = null;
	notify();
};
/**
* Called once the overlay rendered as shown, so that it keeps the screen until it closes. False when a more important
* overlay became due in the same commit and took the screen first.
*/
export const acknowledge = (key) => {
	if (getShown() !== key) return false;
	acknowledged = key;
	return true;
};
export const _resetOverlayQueue = () => {
	due.clear();
	acknowledged = null;
	arrivals = 0;
	notify();
};
