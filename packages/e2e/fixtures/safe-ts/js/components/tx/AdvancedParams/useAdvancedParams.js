import { useMemo, useState } from "../../../stubs/react.js";
import useGasPrice from "../../../hooks/useGasPrice.js";
import useUserNonce from "./useUserNonce.js";
/** The execution parameters: the live estimate with the user's edits, the setter (undefined drops the edits), and the estimate alone. */
export const useAdvancedParams = (gasLimit) => {
	const [manualParams, setManualParams] = useState();
	const [gasPrice] = useGasPrice();
	const userNonce = useUserNonce();
	const estimate = useMemo(() => ({
		userNonce,
		gasLimit,
		maxFeePerGas: gasPrice?.maxFeePerGas,
		maxPriorityFeePerGas: gasPrice?.maxPriorityFeePerGas
	}), [
		userNonce,
		gasLimit,
		gasPrice?.maxFeePerGas,
		gasPrice?.maxPriorityFeePerGas
	]);
	const advancedParams = useMemo(() => ({
		userNonce: manualParams?.userNonce ?? estimate.userNonce,
		gasLimit: manualParams?.gasLimit ?? estimate.gasLimit,
		maxFeePerGas: manualParams?.maxFeePerGas ?? estimate.maxFeePerGas,
		maxPriorityFeePerGas: manualParams?.maxPriorityFeePerGas ?? estimate.maxPriorityFeePerGas
	}), [manualParams, estimate]);
	return [
		advancedParams,
		setManualParams,
		estimate
	];
};
