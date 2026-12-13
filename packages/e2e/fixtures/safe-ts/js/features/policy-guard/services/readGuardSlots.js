import ErrorCodes from "../../../@safe-global/utils/services/exceptions/ErrorCodes.js";
import { checksumAddress } from "../../../@safe-global/utils/utils/addresses.js";
import { getRpcErrorContext } from "../../../hooks/wallets/rpcEndpointInfo.js";
import { logError } from "../../../services/exceptions/index.js";
import { isRateLimitError } from "../../../utils/transaction-errors.js";
import { GUARD_STORAGE_SLOT, MODULE_GUARD_STORAGE_SLOT } from "../public/constants.js";
const toAddress = (slot) => checksumAddress(`0x${slot.slice(2).padStart(64, "0").slice(-40)}`);
export const readGuardSlots = async (provider, safeAddress) => {
	try {
		const [txGuard, moduleGuard] = await Promise.all([provider.getStorage(safeAddress, GUARD_STORAGE_SLOT), provider.getStorage(safeAddress, MODULE_GUARD_STORAGE_SLOT)]);
		return {
			txGuard: toAddress(txGuard),
			moduleGuard: toAddress(moduleGuard)
		};
	} catch (error) {
		if (!isRateLimitError(error)) logError(ErrorCodes._653, error, getRpcErrorContext(provider));
		throw error;
	}
};
