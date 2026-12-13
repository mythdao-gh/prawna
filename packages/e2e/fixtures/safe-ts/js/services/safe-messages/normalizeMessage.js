import { normalizeTypedData } from "../../@safe-global/utils/utils/web3.js";
import { Errors, logError } from "../exceptions/index.js";
/** Falls back to the raw message when it cannot be normalized, so it still renders. */
export const normalizeMessageForDisplay = (message) => {
	try {
		return normalizeTypedData(message);
	} catch (e) {
		logError(Errors._809, e);
		return message;
	}
};
