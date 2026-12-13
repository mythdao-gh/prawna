import { getTotalFee } from "../@safe-global/utils/hooks/useDefaultGasPrice.js";
import useWalletBalance from "./wallets/useWalletBalance.js";
const useWalletCanPay = ({ gasLimit, maxFeePerGas }) => {
	const [walletBalance] = useWalletBalance();
	// Take an optimistic approach and assume the wallet can pay
	// if gasLimit, maxFeePerGas or their walletBalance are missing
	if (gasLimit === undefined || maxFeePerGas === undefined || maxFeePerGas === null || walletBalance === undefined) return true;
	const totalFee = getTotalFee(maxFeePerGas, gasLimit);
	return walletBalance >= totalFee;
};
export default useWalletCanPay;
