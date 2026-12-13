import { selectDelayModifierByRecoverer } from "../store/selectors.js";
import useWallet from "../../../../hooks/wallets/useWallet.js";
import useRecovery from "./useRecovery.js";
export function useIsRecoverer() {
	const [recovery] = useRecovery();
	const wallet = useWallet();
	return Boolean(wallet?.address && recovery && selectDelayModifierByRecoverer(recovery, wallet.address));
}
