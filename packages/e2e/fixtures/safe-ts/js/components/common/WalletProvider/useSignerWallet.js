import { useMemo } from "../../../stubs/react.js";
import { useRouter } from "../../../stubs/next.js";
import { useSafesGetSafeV1Query } from "../../../@safe-global/store/gateway/AUTO_GENERATED/safes.js";
import { sameAddress } from "../../../@safe-global/utils/utils/addresses.js";
import { getNestedWallet } from "../../../utils/nested-safe-wallet.js";
/** The signer for `chainId`: the picked parent Safe, the connected wallet as a Safe, or the wallet itself. */
export const useSignerWallet = ({ wallet, signerAddress, chainId, web3ReadOnly, chosenNonce }) => {
	const router = useRouter();
	const { get: getParentSafeNonce, clear: clearParentSafeNonce } = chosenNonce;
	const { currentData: nestedSafeInfo } = useSafesGetSafeV1Query({
		chainId: chainId || "",
		safeAddress: signerAddress || ""
	}, { skip: !signerAddress || !chainId || sameAddress(signerAddress, wallet?.address || "") });
	// Chain-gated so a same-address Safe on another chain isn't misdetected
	const { currentData: connectedSafeInfo } = useSafesGetSafeV1Query({
		chainId: chainId || "",
		safeAddress: wallet?.address || ""
	}, { skip: !wallet?.address || !chainId || wallet.chainId !== chainId });
	return useMemo(() => {
		if (wallet && nestedSafeInfo && web3ReadOnly) {
			return getNestedWallet(wallet, nestedSafeInfo, web3ReadOnly, router, {
				get: getParentSafeNonce,
				clear: clearParentSafeNonce
			});
		}
		if (wallet && connectedSafeInfo) {
			return {
				...wallet,
				isConnectedSafe: true,
				threshold: connectedSafeInfo.threshold
			};
		}
		return wallet;
	}, [
		wallet,
		nestedSafeInfo,
		connectedSafeInfo,
		web3ReadOnly,
		router,
		getParentSafeNonce,
		clearParentSafeNonce
	]);
};
