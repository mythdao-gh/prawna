import { useSigner } from "./useWallet.js";
import { isSafeSigner } from "../../utils/wallets.js";
/** The signer's address when the signer is itself a Safe, in the app or over WalletConnect; otherwise undefined */
const useSafeSignerAddress = () => {
	const signer = useSigner();
	return signer && isSafeSigner(signer) ? signer.address : undefined;
};
export default useSafeSignerAddress;
