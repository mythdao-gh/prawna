import { useMemo } from "../stubs/react.js";
import { isAddress } from "../stubs/ethers.js";
import { skipToken } from "../stubs/@reduxjs__toolkit__query.js";
import useAddressBook from "./useAddressBook.js";
import { useAppSelector } from "../store/index.js";
import { selectRpc } from "../store/settingsSlice.js";
import { useGetEnsPrimaryNameQuery } from "../store/api/ens.js";
import { getEnsHubChainId, hasHubDomainLookup } from "../@safe-global/utils/utils/ens.js";
import { useChain, useCurrentChain } from "./useChains.js";
export const useAddressResolver = (address) => {
	const addressBook = useAddressBook();
	const currentChain = useCurrentChain();
	const hubChain = useChain(currentChain ? getEnsHubChainId(!!currentChain.isTestnet) : "");
	const customRpc = useAppSelector(selectRpc);
	const name = address ? addressBook[address] : undefined;
	// A partial address is never looked up, so typing needs no debounce
	const lookupArgs = address && isAddress(address) && !name && hubChain && hasHubDomainLookup(hubChain) ? {
		hubChainId: hubChain.chainId,
		address,
		customRpc: customRpc?.[hubChain.chainId]
	} : skipToken;
	const { currentData, isFetching } = useGetEnsPrimaryNameQuery(lookupArgs);
	return useMemo(() => ({
		ens: currentData ?? undefined,
		name,
		resolving: isFetching
	}), [
		currentData,
		name,
		isFetching
	]);
};
