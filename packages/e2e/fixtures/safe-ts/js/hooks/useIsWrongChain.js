import useChainId from "./useChainId.js";
import useWallet from "./wallets/useWallet.js";
const useIsWrongChain = () => {
	const chainId = useChainId();
	const wallet = useWallet();
	return !wallet || !chainId ? false : wallet.chainId !== chainId;
};
export default useIsWrongChain;
