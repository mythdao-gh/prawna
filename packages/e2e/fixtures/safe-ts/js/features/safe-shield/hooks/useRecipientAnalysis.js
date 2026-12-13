import { useWeb3ReadOnly } from "../../../hooks/wallets/web3ReadOnly.js";
import useChainId from "../../../hooks/useChainId.js";
import useSafeAddress from "../../../hooks/useSafeAddress.js";
import { useRecipientAnalysis as useRecipientAnalysisUtils } from "../../../@safe-global/utils/features/safe-shield/hooks/index.js";
import useOwnedSafes from "../../../hooks/useOwnedSafes.js";
import { useMergedAddressBooks } from "../../../hooks/useAllAddressBooks.js";
export function useRecipientAnalysis(recipients) {
	const safeAddress = useSafeAddress();
	const chainId = useChainId();
	const web3ReadOnly = useWeb3ReadOnly();
	const mergedAddressBooks = useMergedAddressBooks(chainId);
	const ownedSafesByChain = useOwnedSafes(chainId);
	const ownedSafes = ownedSafesByChain[chainId] || [];
	return useRecipientAnalysisUtils({
		recipients,
		safeAddress,
		chainId,
		web3ReadOnly,
		ownedSafes,
		isInAddressBook: mergedAddressBooks.has
	});
}
