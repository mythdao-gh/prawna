import useAsync from "../@safe-global/utils/hooks/useAsync.js";
import useSafeInfo from "./useSafeInfo.js";
import useWallet from "./wallets/useWallet.js";
import { isSmartContractWallet } from "../utils/wallets.js";
import { Errors, logError } from "../services/exceptions/index.js";
const useWalletCanRelay = (tx) => {
	const { safe } = useSafeInfo();
	const wallet = useWallet();
	const hasEnoughSignatures = tx && tx.signatures.size >= safe.threshold;
	return useAsync(() => {
		if (!tx || !wallet) return;
		return isSmartContractWallet(wallet.chainId, wallet.address).then((isSCWallet) => {
			if (!isSCWallet) return true;
			return hasEnoughSignatures;
		}).catch((err) => {
			logError(Errors._106, err.message);
			return false;
		});
	}, [
		hasEnoughSignatures,
		tx,
		wallet
	]);
};
export default useWalletCanRelay;
