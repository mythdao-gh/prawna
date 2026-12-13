import { useMemo } from "../../../../stubs/react.js";
import { useAllSafesGrouped } from "../../../../hooks/safes/useAllSafesGrouped.js";
import useChains from "../../../../hooks/useChains.js";
import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
/**
* Hook to get all networks where a specific Safe is active
*
* @param safeAddress - The address of the Safe to check
* @returns Array of network names where the Safe is deployed
*/
export const useNetworksOfSafe = (safeAddress) => {
	// Without an address this returns [] anyway, so skip the owned-safes enumeration entirely.
	const { allMultiChainSafes } = useAllSafesGrouped(undefined, !!safeAddress);
	const { configs: allChains } = useChains();
	const chainMap = useMemo(() => {
		return allChains.reduce((acc, chain) => {
			acc[chain.chainId] = chain;
			return acc;
		}, {});
	}, [allChains]);
	return useMemo(() => {
		if (!safeAddress || !allMultiChainSafes) {
			return [];
		}
		const multiChainSafe = allMultiChainSafes.find((multiSafe) => sameAddress(multiSafe.address, safeAddress));
		if (!multiChainSafe) {
			return [];
		}
		const chainIds = multiChainSafe.safes.map((safeItem) => safeItem.chainId);
		const networkNames = chainIds.map((chainId) => {
			const chainInfo = chainMap[chainId];
			return chainInfo?.chainName || "unknown";
		});
		return networkNames;
	}, [
		safeAddress,
		allMultiChainSafes,
		chainMap
	]);
};
