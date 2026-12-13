import { useCallback } from "../../../stubs/react.js";
import useChainId from "../../../hooks/useChainId.js";
import { useCurrentChain } from "../../../hooks/useChains.js";
import useIsSafeOwner from "../../../hooks/useIsSafeOwner.js";
import useSafeInfo from "../../../hooks/useSafeInfo.js";
import { getLegacyChainName } from "../utils.js";
import { useNestedSafeOwners } from "../../../hooks/useNestedSafeOwners.js";
import { useGetIsWalletProposer } from "../../../hooks/useProposers.js";
const useGetSafeInfo = () => {
	const { safe, safeAddress } = useSafeInfo();
	const isOwner = useIsSafeOwner();
	const getIsWalletProposer = useGetIsWalletProposer();
	const nestedSafeOwners = useNestedSafeOwners();
	const chainId = useChainId();
	const chain = useCurrentChain();
	const chainName = chain?.chainName || "";
	return useCallback(async () => {
		const canPropose = isOwner || !!nestedSafeOwners?.length || await getIsWalletProposer();
		return {
			safeAddress,
			chainId: parseInt(chainId, 10),
			owners: safe.owners.map((owner) => owner.value),
			threshold: safe.threshold,
			isReadOnly: !canPropose,
			nonce: safe.nonce,
			implementation: safe.implementation.value,
			modules: safe.modules ? safe.modules.map((module) => module.value) : null,
			fallbackHandler: safe.fallbackHandler ? safe.fallbackHandler?.value : null,
			guard: safe.guard?.value || null,
			version: safe.version || null,
			network: getLegacyChainName(chainName || "", chainId).toUpperCase()
		};
	}, [
		safeAddress,
		chainId,
		safe.owners,
		safe.threshold,
		safe.nonce,
		safe.implementation.value,
		safe.modules,
		safe.fallbackHandler,
		safe.guard?.value,
		safe.version,
		isOwner,
		nestedSafeOwners,
		getIsWalletProposer,
		chainName
	]);
};
export default useGetSafeInfo;
