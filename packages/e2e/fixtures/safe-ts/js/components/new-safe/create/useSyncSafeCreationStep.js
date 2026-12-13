import { useEffect } from "../../../stubs/react.js";
import useWallet from "../../../hooks/wallets/useWallet.js";
import { useCurrentChain } from "../../../hooks/useChains.js";
const useSyncSafeCreationStep = (setStep, networks) => {
	const wallet = useWallet();
	const currentChain = useCurrentChain();
	useEffect(() => {
		// Jump to choose name and network step if there is no pending Safe or if the selected network does not match the connected network
		if (!wallet || networks.length === 1 && currentChain?.chainId !== networks[0].chainId) {
			setStep(0);
			return;
		}
	}, [
		currentChain?.chainId,
		networks,
		setStep,
		wallet
	]);
};
export default useSyncSafeCreationStep;
