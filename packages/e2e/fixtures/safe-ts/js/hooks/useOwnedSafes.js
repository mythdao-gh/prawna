import { useMemo } from "../stubs/react.js";
import useWallet from "./wallets/useWallet.js";
import useChainId from "./useChainId.js";
import { useOwnersGetSafesByOwnerV1Query } from "../@safe-global/store/gateway/AUTO_GENERATED/owners.js";
const useOwnedSafes = (customChainId) => {
	const currentChainId = useChainId();
	const chainId = customChainId ?? currentChainId;
	const { address: walletAddress } = useWallet() || {};
	const { currentData: ownedSafes } = useOwnersGetSafesByOwnerV1Query({
		chainId,
		ownerAddress: walletAddress || ""
	}, { skip: !walletAddress });
	const result = useMemo(() => ({ [chainId]: ownedSafes?.safes ?? [] }), [chainId, ownedSafes]);
	return result ?? {};
};
export default useOwnedSafes;
