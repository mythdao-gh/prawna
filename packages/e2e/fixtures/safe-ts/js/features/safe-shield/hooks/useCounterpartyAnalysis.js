import { useContext } from "../../../stubs/react.js";
import { useCounterpartyAnalysis as useCounterpartyAnalysisUtils } from "../../../@safe-global/utils/features/safe-shield/hooks/index.js";
import { SafeTxContext } from "../../../@safe-global/views/components/tx-flow/SafeTxContext.js";
import { useWeb3ReadOnly } from "../../../hooks/wallets/web3ReadOnly.js";
import useChainId from "../../../hooks/useChainId.js";
import useSafeAddress from "../../../hooks/useSafeAddress.js";
import useOwnedSafes from "../../../hooks/useOwnedSafes.js";
import { useMergedAddressBooks } from "../../../hooks/useAllAddressBooks.js";
/** `enabled=false` keeps the CGW call off (Pro-only feature) while still returning idle results. */
export function useCounterpartyAnalysis(overrideSafeTx, enabled = true) {
	const safeAddress = useSafeAddress();
	const chainId = useChainId();
	const web3ReadOnly = useWeb3ReadOnly();
	const mergedAddressBooks = useMergedAddressBooks(chainId);
	const ownedSafesByChain = useOwnedSafes(chainId);
	const { safeTx } = useContext(SafeTxContext);
	const ownedSafes = ownedSafesByChain[chainId] || [];
	return useCounterpartyAnalysisUtils({
		safeAddress,
		chainId,
		safeTx: enabled ? overrideSafeTx || safeTx : undefined,
		isInAddressBook: mergedAddressBooks.has,
		ownedSafes,
		web3ReadOnly
	});
}
