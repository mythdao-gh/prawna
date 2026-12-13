import { useWeb3ReadOnly } from "../../../hooks/wallets/web3ReadOnly.js";
import useWallet from "../../../hooks/wallets/useWallet.js";
import useAsync from "../../../@safe-global/utils/hooks/useAsync.js";
import { useCurrentChain } from "../../../hooks/useChains.js";
import { estimateSafeCreationGas } from "./logic/index.js";
export const useEstimateSafeCreationGas = (undeployedSafe) => {
	const web3ReadOnly = useWeb3ReadOnly();
	const chain = useCurrentChain();
	const wallet = useWallet();
	const [gasLimit, gasLimitError, gasLimitLoading] = useAsync(() => {
		if (!wallet?.address || !chain || !web3ReadOnly || !undeployedSafe) return;
		return estimateSafeCreationGas(chain, web3ReadOnly, wallet.address, undeployedSafe);
	}, [
		wallet?.address,
		chain,
		web3ReadOnly,
		undeployedSafe
	]);
	return {
		gasLimit,
		gasLimitError,
		gasLimitLoading
	};
};
