import { useEffect } from "../../../stubs/react.js";
import useAsync from "./useAsync.js";
import chains from "../config/chains.js";
import { getEncodedSafeTx, GasMultipliers, incrementByGasMultiplier, getGasLimitForZkSync } from "./coreSDK/gasLimitUtils.js";
export const useGasLimit = ({ chainId, safeSDK, web3ReadOnly, isOwner, safeAddress, walletAddress, logError, safeTx, threshold }) => {
	const hasSafeTxGas = !!safeTx?.data?.safeTxGas;
	const [gasLimit, gasLimitError, gasLimitLoading] = useAsync(async () => {
		if (!safeAddress || !walletAddress || !safeSDK || !web3ReadOnly || !safeTx) return;
		const encodedSafeTx = getEncodedSafeTx(safeSDK, safeTx, isOwner ? walletAddress : undefined, safeTx.signatures.size < threshold);
		// if we are dealing with zksync and the walletAddress is a Safe, we have to do some magic
		// FIXME a new check to indicate ZKsync chain will be added to the config service and available under ChainInfo
		if ((chainId === chains.zksync || chainId === chains.lens) && await web3ReadOnly.getCode(walletAddress) !== "0x") {
			return getGasLimitForZkSync(web3ReadOnly, safeSDK, safeTx, chainId, safeAddress);
		}
		return web3ReadOnly.estimateGas({
			to: safeAddress,
			from: walletAddress,
			data: encodedSafeTx
		}).then((gasLimit) => {
			// Due to a bug in Nethermind estimation, we need to increment the gasLimit by 30%
			// when the safeTxGas is defined and not 0. Currently Nethermind is used only for Gnosis Chain.
			if (chainId === chains.gno && hasSafeTxGas) {
				return incrementByGasMultiplier(gasLimit, GasMultipliers[chains.gno]);
			}
			return gasLimit;
		});
	}, [
		safeAddress,
		walletAddress,
		safeSDK,
		web3ReadOnly,
		safeTx,
		isOwner,
		hasSafeTxGas,
		threshold,
		chainId
	]);
	useEffect(() => {
		if (gasLimitError && logError) {
			logError(gasLimitError.message);
		}
	}, [gasLimitError, logError]);
	return {
		gasLimit,
		gasLimitError,
		gasLimitLoading
	};
};
