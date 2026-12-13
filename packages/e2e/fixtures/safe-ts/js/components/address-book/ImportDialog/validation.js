import { validateAddress } from "../../../@safe-global/utils/utils/validation.js";
export const abCsvReaderValidator = ({ size }) => {
	if (size > 1e6) {
		return ["Address book cannot be larger than 1MB"];
	}
};
// A workspace export adds a `tags` column; the local address book ignores it
export const hasValidAbHeader = (header) => {
	const [address, name, chainId, ...rest] = header;
	const hasValidTags = rest.length === 0 || rest.length === 1 && rest[0] === "tags";
	return address === "address" && name === "name" && chainId === "chainId" && hasValidTags;
};
export const hasValidAbEntryAddresses = (entries) => {
	return entries.every((entry) => entry.length >= 1 && !validateAddress(entry[0]));
};
export const hasValidAbNames = (entries) => {
	return entries.every((entry) => entry.length >= 2 && !!entry[1]);
};
export const abOnUploadValidator = ({ data, errors }) => {
	const [header, ...entries] = data;
	// papaparse error
	if (errors.length > 0) {
		return errors[0].message;
	}
	// Empty CSV
	if (data.length === 0) {
		return "CSV file is empty";
	}
	// Wrong header
	if (!hasValidAbHeader(header)) {
		return "Invalid or corrupt address book header";
	}
	// No entries
	if (entries.length === 0) {
		return "No entries found in address book";
	}
	// We + 2 to each row to make up for header and index
	// An entry has invalid address
	if (!hasValidAbEntryAddresses(entries)) {
		const i = entries.findIndex((entry) => entry.length >= 1 ? validateAddress(entry[0]) : true);
		return `Address book contains an invalid address on row ${i + 2}`;
	}
	// An entry has invalid name
	if (!hasValidAbNames(entries)) {
		const i = entries.findIndex((entry) => entry.length >= 2 ? !entry[1] : true);
		return `Address book contains an invalid name on row ${i + 2}`;
	}
};
