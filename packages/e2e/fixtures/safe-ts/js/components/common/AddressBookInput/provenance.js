import { ContactSource } from "../../../hooks/useAllAddressBooks.js";
import { formatTimeInWords } from "../../../@safe-global/utils/utils/date.js";
const parseTimestamp = (timestamp) => {
	if (!timestamp) return undefined;
	const time = Date.parse(timestamp);
	return Number.isNaN(time) ? undefined : time;
};
export const formatRelativeTime = (timestamp) => {
	const time = parseTimestamp(timestamp);
	return time === undefined ? undefined : formatTimeInWords(time);
};
export const formatExactTime = (timestamp) => {
	const time = parseTimestamp(timestamp);
	return time === undefined ? undefined : new Intl.DateTimeFormat(undefined, {
		dateStyle: "medium",
		timeStyle: "short"
	}).format(time);
};
export const getProvenanceLine = (contact, memberName, resolveName) => {
	if (contact.source === ContactSource.local) {
		return { text: "Saved on this device" };
	}
	if (contact.createdBy) {
		// Prefer the space member name, then an address book name; otherwise show the
		// raw actor value (name, email, or address) as-is — the UI ellipsizes it
		return {
			text: "Added by",
			actor: memberName || resolveName?.(contact.createdBy) || contact.createdBy,
			timestamp: contact.createdAt || undefined
		};
	}
	return undefined;
};
