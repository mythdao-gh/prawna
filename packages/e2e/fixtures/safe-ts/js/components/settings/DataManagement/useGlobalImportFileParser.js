import { logError } from "../../../services/exceptions/index.js";
import ErrorCodes from "../../../@safe-global/utils/services/exceptions/ErrorCodes.js";
import { migrateAddedSafes } from "../../../services/ls-migration/addedSafes.js";
import { migrateAddressBook } from "../../../services/ls-migration/addressBook.js";
import { isChecksummedAddress } from "../../../@safe-global/utils/utils/addresses.js";
import { useMemo } from "../../../stubs/react.js";
export let SAFE_EXPORT_VERSION = /* @__PURE__ */ function(SAFE_EXPORT_VERSION) {
	SAFE_EXPORT_VERSION["V1"] = "1.0";
	SAFE_EXPORT_VERSION["V2"] = "2.0";
	SAFE_EXPORT_VERSION["V3"] = "3.0";
	return SAFE_EXPORT_VERSION;
}({});
export let ImportErrors = /* @__PURE__ */ function(ImportErrors) {
	ImportErrors["INVALID_VERSION"] = "The file is not a valid export.";
	ImportErrors["INVALID_JSON_FORMAT"] = "The JSON format is invalid.";
	ImportErrors["NO_IMPORT_DATA_FOUND"] = "This file contains no importable data.";
	return ImportErrors;
}({});
const countEntries = (data) => Object.values(data).reduce((count, entry) => count + Object.keys(entry).length, 0);
export const _filterValidAbEntries = (ab) => {
	if (!ab) {
		return undefined;
	}
	return Object.entries(ab).reduce((acc, [chainId, chainAb]) => {
		const sanitizedChainAb = Object.entries(chainAb).reduce((acc, [address, name]) => {
			// Legacy imported address books could have undefined name or address entries
			if (name?.trim() && address && isChecksummedAddress(address)) {
				acc[address] = name;
			}
			return acc;
		}, {});
		if (Object.keys(sanitizedChainAb).length > 0) {
			acc[chainId] = sanitizedChainAb;
		}
		return acc;
	}, {});
};
export const useGlobalImportJsonParser = (jsonData) => {
	return useMemo(() => {
		const data = {
			addressBookEntriesCount: 0,
			addedSafesCount: 0,
			addressBook: undefined,
			addedSafes: undefined,
			settings: undefined,
			safeApps: undefined,
			undeployedSafes: undefined,
			visitedSafes: undefined
		};
		if (!jsonData) {
			return data;
		}
		let parsedFile;
		try {
			parsedFile = JSON.parse(jsonData);
		} catch (err) {
			logError(ErrorCodes._704, err);
			data.error = ImportErrors.INVALID_JSON_FORMAT;
			return data;
		}
		if (!parsedFile.data || Object.keys(parsedFile.data).length === 0) {
			data.error = ImportErrors.NO_IMPORT_DATA_FOUND;
			return data;
		}
		switch (parsedFile.version) {
			case SAFE_EXPORT_VERSION.V1: {
				data.addressBook = migrateAddressBook(parsedFile.data) ?? undefined;
				data.addedSafes = migrateAddedSafes(parsedFile.data) ?? undefined;
				break;
			}
			case SAFE_EXPORT_VERSION.V2: {
				data.addressBook = _filterValidAbEntries(parsedFile.data.addressBook);
				data.addedSafes = parsedFile.data.addedSafes;
				data.settings = parsedFile.data.settings;
				data.safeApps = parsedFile.data.safeApps;
				data.undeployedSafes = parsedFile.data.undeployedSafes;
				break;
			}
			case SAFE_EXPORT_VERSION.V3: {
				data.addressBook = _filterValidAbEntries(parsedFile.data.addressBook);
				data.addedSafes = parsedFile.data.addedSafes;
				data.settings = parsedFile.data.settings;
				data.safeApps = parsedFile.data.safeApps;
				data.undeployedSafes = parsedFile.data.undeployedSafes;
				data.visitedSafes = parsedFile.data.visitedSafes;
				break;
			}
			default: {
				data.error = ImportErrors.INVALID_VERSION;
			}
		}
		data.addressBookEntriesCount = data.addressBook ? countEntries(data.addressBook) : 0;
		data.addedSafesCount = data.addedSafes ? countEntries(data.addedSafes) : 0;
		return data;
	}, [jsonData]);
};
