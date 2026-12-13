import useAsync from "../../@safe-global/utils/hooks/useAsync.js";
import useWallet from "./useWallet.js";
import { useWeb3ReadOnly } from "./web3ReadOnly.js";
const useWalletBalance = () => {
	const web3ReadOnly = useWeb3ReadOnly();
	const wallet = useWallet();
	return useAsync(async () => {
		if (!wallet || !web3ReadOnly) {
			return undefined;
		}
		const balance = await web3ReadOnly.getBalance(wallet.address, "latest");
		return balance;
	}, [wallet, web3ReadOnly]);
};
export default useWalletBalance;
