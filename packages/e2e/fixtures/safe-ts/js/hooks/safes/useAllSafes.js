import { useMemo } from "../../stubs/react.js";
import { useAppSelector } from "../../store/index.js";
import { selectAllAddedSafes } from "../../store/addedSafesSlice.js";
import useChains from "../useChains.js";
import useWallet from "../wallets/useWallet.js";
import { selectAllAddressBooks } from "../../store/addressBookSlice.js";
import { selectAllVisitedSafes } from "../../store/visitedSafesSlice.js";
import { selectUndeployedSafes } from "../../features/counterfactual/public/store/undeployedSafesSlice.js";
import { sameAddress } from "../../@safe-global/utils/utils/addresses.js";
import useAllOwnedSafes from "./useAllOwnedSafes.js";
export const _prepareAddresses = (chainId, allAdded, allOwned, allUndeployed) => {
	const addedOnChain = Object.keys(allAdded[chainId] || {});
	const ownedOnChain = allOwned[chainId] || [];
	const undeployedOnChain = Object.keys(allUndeployed[chainId] || {});
	const combined = [
		...addedOnChain,
		...ownedOnChain,
		...undeployedOnChain
	];
	// We need to sort to prevent potential jumps when pinning safes
	return [...new Set(combined)].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
};
export const _buildSafeItem = (chainId, address, walletAddress, allAdded, allOwned, allUndeployed, allVisitedSafes, allSafeNames) => {
	const addedSafe = allAdded[chainId]?.[address];
	const isPinned = Boolean(addedSafe);
	const undeployedSafeOwners = allUndeployed[chainId]?.[address]?.props.safeAccountConfig.owners || [];
	// Determine if the user is an owner
	const isOwnerFromCF = undeployedSafeOwners.some((ownedAddress) => sameAddress(walletAddress, ownedAddress));
	const isOwnedSafe = (allOwned[chainId] || []).includes(address);
	const isOwned = isOwnedSafe || isOwnerFromCF;
	const lastVisited = allVisitedSafes[chainId]?.[address]?.lastVisited || 0;
	const name = allSafeNames[chainId]?.[address];
	return {
		chainId,
		address,
		isReadOnly: !isOwned,
		isPinned,
		lastVisited,
		name
	};
};
/**
* @param fetchOwnedSafes When false, skips the owned-safes enumeration and treats no safes as owned
*   (everything read-only). Defaults to true; lets consumers that only need it conditionally avoid
*   the request until it's relevant.
*/
const useAllSafes = (fetchOwnedSafes = true) => {
	const { address: walletAddress = "" } = useWallet() || {};
	const [allOwned = {}] = useAllOwnedSafes(fetchOwnedSafes ? walletAddress : "");
	const { configs } = useChains();
	const allAdded = useAppSelector(selectAllAddedSafes);
	const allUndeployed = useAppSelector(selectUndeployedSafes);
	const allVisitedSafes = useAppSelector(selectAllVisitedSafes);
	const allSafeNames = useAppSelector(selectAllAddressBooks);
	return useMemo(() => {
		const allChainIds = configs.map((config) => config.chainId);
		return allChainIds.flatMap((chainId) => {
			const uniqueAddresses = _prepareAddresses(chainId, allAdded, allOwned, allUndeployed);
			return uniqueAddresses.map((address) => {
				return _buildSafeItem(chainId, address, walletAddress, allAdded, allOwned, allUndeployed, allVisitedSafes, allSafeNames);
			});
		});
	}, [
		allAdded,
		allOwned,
		allUndeployed,
		configs,
		walletAddress,
		allVisitedSafes,
		allSafeNames
	]);
};
export default useAllSafes;
