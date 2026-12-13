import useSafeInfo from "./useSafeInfo.js";
import { isOwner } from "../utils/transaction-guards.js";
import { useSigner } from "./wallets/useWallet.js";
const useIsSafeOwner = () => {
	const { safe } = useSafeInfo();
	const signer = useSigner();
	return isOwner(safe.owners, signer?.address);
};
export default useIsSafeOwner;
