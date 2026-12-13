import { useMemo } from "../stubs/react.js";
import { useWeb3ReadOnly } from "./wallets/web3ReadOnly.js";
import { getSharedReadOnlyProvider } from "./wallets/sharedReadOnlyProvider.js";
import { useChain, useCurrentChain } from "./useChains.js";
import { useAppSelector } from "../store/index.js";
import { selectRpc } from "../store/settingsSlice.js";
import { getEnsHubChainId, hasHubDomainLookup } from "../@safe-global/utils/utils/ens.js";
// Fails closed when the hub chain is missing from config: ENS must never fall back to another RPC.
export const useEnsHubProvider = (targetChain) => {
	const globalProvider = useWeb3ReadOnly();
	const currentChain = useCurrentChain();
	const customRpc = useAppSelector(selectRpc);
	const hubChainId = targetChain ? getEnsHubChainId(!!targetChain.isTestnet) : undefined;
	const hubChain = useChain(hubChainId || "");
	const provider = useMemo(() => {
		if (!hubChain) return undefined;
		if (hubChain.chainId === currentChain?.chainId) return globalProvider;
		return getSharedReadOnlyProvider(hubChain, customRpc?.[hubChain.chainId]);
	}, [
		hubChain,
		currentChain?.chainId,
		globalProvider,
		customRpc
	]);
	const isDomainLookupEnabled = hasHubDomainLookup(hubChain);
	return useMemo(() => ({
		hubChain,
		provider,
		isDomainLookupEnabled
	}), [
		hubChain,
		provider,
		isDomainLookupEnabled
	]);
};
