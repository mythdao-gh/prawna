import { OrderByOption } from "../../store/orderByPreferenceSlice.js";
const byAddress = (a, b) => a.address.toLowerCase().localeCompare(b.address.toLowerCase());
export const nameComparator = (a, b) => {
	// Named safes sort A→Z first; unnamed ones sort by address, always after the named ones.
	if (!a.name && !b.name) return byAddress(a, b);
	if (!a.name) return 1;
	if (!b.name) return -1;
	return a.name.localeCompare(b.name) || byAddress(a, b);
};
export const lastVisitedComparator = (a, b) => {
	return b.lastVisited - a.lastVisited;
};
/**
* Orders safes by an explicit, user-defined sequence of lowercased addresses. Addresses missing
* from the sequence (e.g. a Safe trusted after the order was saved) sink to the bottom, where they
* keep a stable A→Z order so the list never jumps around them.
*/
export const manualComparator = (order) => {
	const rank = new Map(order.map((address, index) => [address.toLowerCase(), index]));
	return (a, b) => {
		const ai = rank.get(a.address.toLowerCase()) ?? Infinity;
		const bi = rank.get(b.address.toLowerCase()) ?? Infinity;
		if (ai !== bi) return ai - bi;
		return nameComparator(a, b);
	};
};
export const getComparator = (orderBy, manualOrder) => {
	if (orderBy === OrderByOption.MANUAL) {
		// Without a saved order (or on a surface that defines none), Manual falls back to A→Z.
		return manualOrder && manualOrder.length > 0 ? manualComparator(manualOrder) : nameComparator;
	}
	return orderBy === OrderByOption.NAME ? nameComparator : lastVisitedComparator;
};
