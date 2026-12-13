import { Interface } from "../../../stubs/ethers.js";
import ErrorCodes from "../../../@safe-global/utils/services/exceptions/ErrorCodes.js";
import { POLICY_GUARD_ABI } from "../../../@safe-global/utils/services/policy-guard/policyGuardAbi.js";
import { getRpcErrorContext } from "../../../hooks/wallets/rpcEndpointInfo.js";
import { logError } from "../../../services/exceptions/index.js";
import { isRateLimitError } from "../../../utils/transaction-errors.js";
const guardInterface = new Interface(POLICY_GUARD_ABI);
/** The guard's root-activation delay, in seconds */
export const readGuardDelay = async (provider, guardAddress) => {
	let result;
	try {
		result = await provider.call({
			to: guardAddress,
			data: guardInterface.encodeFunctionData("DELAY")
		});
	} catch (error) {
		if (!isRateLimitError(error)) logError(ErrorCodes._657, error, getRpcErrorContext(provider));
		throw error;
	}
	const [delay] = guardInterface.decodeFunctionResult("DELAY", result);
	return Number(delay);
};
