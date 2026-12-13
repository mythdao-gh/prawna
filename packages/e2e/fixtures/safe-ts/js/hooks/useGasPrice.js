import { useCallback } from "../stubs/react.js";
import { useCurrentChain } from "./useChains.js";
import { useWeb3ReadOnly } from "./wallets/web3ReadOnly.js";
import { useDefaultGasPrice } from "../@safe-global/utils/hooks/useDefaultGasPrice.js";
const useGasPrice = (isSpeedUp = false) => {
	const chain = useCurrentChain();
	const provider = useWeb3ReadOnly();
	const logError = useCallback((e) => {
		console.error(e);
	}, []);
	const [gasPrice, gasPriceError, gasPriceLoading] = useDefaultGasPrice(chain, provider, {
		isSpeedUp,
		withPooling: true,
		logError
	});
	return [
		gasPrice,
		gasPriceError,
		gasPriceLoading
	];
};
export default useGasPrice;
