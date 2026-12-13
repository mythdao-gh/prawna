import { getTotalFee } from "./useDefaultGasPrice.js";
const useSignerCanPay = ({ gasLimit, maxFeePerGas, balance }) => {
	// Take an optimistic approach and assume the signer can pay
	// if gasLimit, maxFeePerGas or their balance are missing
	if (gasLimit === undefined || maxFeePerGas === undefined || maxFeePerGas === null || balance === undefined) return true;
	const totalFee = getTotalFee(maxFeePerGas, gasLimit);
	return balance >= totalFee;
};
export default useSignerCanPay;
