import uniqueId from "../../../../../stubs/lodash.js";
export const createAllowlistEntry = (token, recipients = []) => ({
	id: uniqueId("allowlist-entry-"),
	token,
	recipients
});
export const createDefaultAllowlistValues = () => ({ entries: [createAllowlistEntry()] });
