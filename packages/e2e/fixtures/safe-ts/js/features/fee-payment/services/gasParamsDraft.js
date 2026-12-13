import { safeFormatUnits, safeParseUnits } from "../../../@safe-global/utils/utils/formatters.js";
import { FLOAT_REGEX } from "../../../@safe-global/utils/utils/validation.js";
import { BASE_TX_GAS } from "../../../config/constants.js";
const INTEGER_REGEX = /^\d+$/;
const formatGwei = (value) => value === null || value === undefined ? "" : safeFormatUnits(value);
// The fee fields accept a comma as decimal separator, like the old Advanced parameters form did.
const parseGwei = (value) => value.trim() === "" ? undefined : safeParseUnits(value.trim().replace(",", "."));
export const toGasParamsDraft = (params) => ({
	userNonce: params.userNonce?.toString() ?? "",
	gasLimit: params.gasLimit?.toString() ?? "",
	maxPriorityFeePerGas: formatGwei(params.maxPriorityFeePerGas),
	maxFeePerGas: formatGwei(params.maxFeePerGas)
});
/** Only call on a draft without errors. */
export const fromGasParamsDraft = (draft) => ({
	userNonce: Number(draft.userNonce),
	gasLimit: BigInt(draft.gasLimit.trim()),
	maxPriorityFeePerGas: parseGwei(draft.maxPriorityFeePerGas),
	maxFeePerGas: parseGwei(draft.maxFeePerGas)
});
const validateAmount = (value) => {
	if (value.trim() === "") return "REQUIRED";
	if (!FLOAT_REGEX.test(value.trim()) || parseGwei(value) === undefined) return "INVALID_AMOUNT";
	return undefined;
};
/** Without EIP-1559 there is no priority fee: `maxFeePerGas` holds the gas price. */
export const validateGasParamsDraft = (draft, isEIP1559) => {
	const errors = {};
	if (!INTEGER_REGEX.test(draft.userNonce.trim())) errors.userNonce = "NOT_INTEGER";
	const gasLimit = draft.gasLimit.trim();
	if (gasLimit === "") errors.gasLimit = "REQUIRED";
	else if (!INTEGER_REGEX.test(gasLimit)) errors.gasLimit = "NOT_INTEGER";
	else if (BigInt(gasLimit) < BigInt(BASE_TX_GAS)) errors.gasLimit = "BELOW_MIN_GAS_LIMIT";
	const maxFeeError = validateAmount(draft.maxFeePerGas);
	if (maxFeeError) errors.maxFeePerGas = maxFeeError;
	if (isEIP1559) {
		const priorityFeeError = validateAmount(draft.maxPriorityFeePerGas);
		if (priorityFeeError) errors.maxPriorityFeePerGas = priorityFeeError;
		else if (!maxFeeError && parseGwei(draft.maxPriorityFeePerGas) > parseGwei(draft.maxFeePerGas)) errors.maxFeePerGas = "BELOW_PRIORITY_FEE";
	}
	return errors;
};
export const isSameGasParamsDraft = (a, b) => a.userNonce === b.userNonce && a.gasLimit === b.gasLimit && a.maxPriorityFeePerGas === b.maxPriorityFeePerGas && a.maxFeePerGas === b.maxFeePerGas;
