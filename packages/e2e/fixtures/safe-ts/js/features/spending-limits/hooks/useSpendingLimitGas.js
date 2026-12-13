import useWallet from "../../../hooks/wallets/useWallet.js";
import { useWeb3ReadOnly } from "../../../hooks/wallets/web3ReadOnly.js";
import { getSpendingLimitContract } from "../services/spendingLimitContracts.js";
import useAsync from "../../../@safe-global/utils/hooks/useAsync.js";
import useChainId from "../../../hooks/useChainId.js";
import useSafeInfo from "../../../hooks/useSafeInfo.js";
const useSpendingLimitGas = (params) => {
	const chainId = useChainId();
	const provider = useWeb3ReadOnly();
	const wallet = useWallet();
	const { safe } = useSafeInfo();
	const [gasLimit, gasLimitError, gasLimitLoading] = useAsync(async () => {
		if (!provider || !wallet || !safe.modules?.length) return;
		const contract = getSpendingLimitContract(chainId, safe.modules, provider);
		const data = contract.interface.encodeFunctionData("executeAllowanceTransfer", [
			params.safeAddress,
			params.token,
			params.to,
			params.amount,
			params.paymentToken,
			params.payment,
			params.delegate,
			params.signature
		]);
		return provider.estimateGas({
			to: await contract.getAddress(),
			from: wallet.address,
			data
		});
	}, [
		provider,
		wallet,
		chainId,
		params,
		safe.modules
	]);
	return {
		gasLimit,
		gasLimitError,
		gasLimitLoading
	};
};
export default useSpendingLimitGas;
