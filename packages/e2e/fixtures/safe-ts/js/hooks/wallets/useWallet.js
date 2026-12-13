import { useContext } from "../../stubs/react.js";
import { WalletContext } from "../../components/common/WalletProvider/WalletContext.js";
const useWallet = () => {
	return useContext(WalletContext)?.connectedWallet ?? null;
};
export const useSigner = () => {
	return useContext(WalletContext)?.signer ?? null;
};
export const useWalletContext = () => {
	return useContext(WalletContext);
};
export default useWallet;
