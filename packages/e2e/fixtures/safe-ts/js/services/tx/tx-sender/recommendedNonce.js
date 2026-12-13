import { Operation } from "../../../@safe-global/store/gateway/types.js";
import { Errors, logError } from "../../exceptions/index.js";
import { isLegacyVersion } from "../../../@safe-global/utils/services/contracts/utils.js";
import { postSafeGasEstimation, getNonces as fetchNonces } from "../../../utils/transactions.js";
export const fetchRecommendedParams = async (chainId, safeAddress, txParams) => {
	return postSafeGasEstimation(chainId, safeAddress, {
		to: txParams.to,
		value: txParams.value,
		data: txParams.data,
		operation: txParams.operation || Operation.CALL
	});
};
export const getSafeTxGas = async (chainId, safeAddress, safeVersion, safeTxData) => {
	const isSafeTxGasRequired = isLegacyVersion(safeVersion);
	// For 1.3.0+ Safes safeTxGas is not required
	if (!isSafeTxGasRequired) return "0";
	try {
		const estimation = await fetchRecommendedParams(chainId, safeAddress, safeTxData);
		return estimation.safeTxGas;
	} catch (e) {
		logError(Errors._616, e);
	}
};
export const getNonces = async (chainId, safeAddress) => {
	try {
		return await fetchNonces(chainId, safeAddress);
	} catch (e) {
		logError(Errors._616, e);
	}
};
