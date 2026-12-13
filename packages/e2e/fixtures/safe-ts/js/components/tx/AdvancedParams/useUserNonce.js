import useAsync from "../../../@safe-global/utils/hooks/useAsync.js";
import useWallet from "../../../hooks/wallets/useWallet.js";
import { getUserNonce } from "../../../hooks/wallets/web3.js";
const useUserNonce = () => {
	const wallet = useWallet();
	const [userNonce] = useAsync(() => {
		if (!wallet) return;
		return getUserNonce(wallet.address);
	}, [wallet]);
	return userNonce;
};
export default useUserNonce;
