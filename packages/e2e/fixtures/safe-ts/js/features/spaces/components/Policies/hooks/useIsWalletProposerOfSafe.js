import useProposers, { hasDelegate } from "../../../../../hooks/useProposers.js";
import useWallet from "../../../../../hooks/wallets/useWallet.js";
/** Undefined until the proposers of the Safe have loaded. */
export const useIsWalletProposerOfSafe = (safe, { skip = false } = {}) => {
	const wallet = useWallet();
	const { currentData } = useProposers(safe, { skip: skip || !wallet });
	return currentData ? hasDelegate(currentData, wallet?.address) : undefined;
};
