import groupBy from "../../stubs/lodash.js";
import useAllSafes from "./useAllSafes.js";
import { useMemo } from "../../stubs/react.js";
import { sameAddress } from "../../@safe-global/utils/utils/addresses.js";
import { selectAllAddressBooks } from "../../store/addressBookSlice.js";
import useWallet from "../wallets/useWallet.js";
import useAllOwnedSafes from "./useAllOwnedSafes.js";
import { useAppSelector } from "../../store/index.js";
import { isMultiChainSafeItem } from "./isMultiChainSafeItem.js";
// Defined in a dependency-free leaf module to avoid an import cycle; re-exported here (and via the
// `@/hooks/safes` barrel) so existing consumers keep importing it from the same place.
export { isMultiChainSafeItem };
export const _buildMultiChainSafeItem = (address, safes) => {
	const isPinned = safes.some((safe) => safe.isPinned);
	const lastVisited = safes.reduce((acc, safe) => Math.max(acc, safe.lastVisited || 0), 0);
	const name = safes.find((safe) => safe.name !== undefined)?.name;
	return {
		address,
		safes,
		isPinned,
		lastVisited,
		name
	};
};
export function _buildSafeItems(safes, allSafeNames, allOwned, allVisitedSafes) {
	const result = [];
	for (const chainId in safes) {
		const addresses = safes[chainId];
		addresses?.forEach((address) => {
			const isReadOnly = !!allOwned && !(allOwned[chainId] || []).some((owned) => sameAddress(owned, address));
			const name = allSafeNames[chainId]?.[address];
			const lastVisited = allVisitedSafes?.[chainId]?.[address]?.lastVisited || 0;
			result.push({
				chainId,
				address,
				isReadOnly,
				isPinned: false,
				lastVisited,
				name
			});
		});
	}
	return result;
}
export function flattenSafeItems(items) {
	return items.flatMap((item) => isMultiChainSafeItem(item) ? item.safes : [item]);
}
export const _getMultiChainAccounts = (safes) => {
	const groupedByAddress = groupBy(safes, (safe) => safe.address);
	return Object.entries(groupedByAddress).filter((entry) => entry[1].length > 1).map((entry) => {
		const [address, safes] = entry;
		return _buildMultiChainSafeItem(address, safes);
	});
};
export const _getSingleChainAccounts = (safes, allMultiChainSafes) => {
	return safes.filter((safe) => !allMultiChainSafes.some((multiSafe) => sameAddress(multiSafe.address, safe.address)));
};
export const _groupAndSort = (items, sortComparator) => {
	const multi = _getMultiChainAccounts(items);
	const single = _getSingleChainAccounts(items, multi);
	return [...multi, ...single].sort(sortComparator);
};
export const useAllSafesGrouped = (customSafes, fetchOwnedSafes = true) => {
	const safes = useAllSafes(fetchOwnedSafes);
	const allSafes = customSafes ?? safes;
	return useMemo(() => {
		if (!allSafes) {
			return {
				allMultiChainSafes: undefined,
				allSingleSafes: undefined
			};
		}
		const allMultiChainSafes = _getMultiChainAccounts(allSafes);
		const allSingleSafes = _getSingleChainAccounts(allSafes, allMultiChainSafes);
		return {
			allMultiChainSafes,
			allSingleSafes
		};
	}, [allSafes]);
};
export const useOwnedSafesGrouped = () => {
	const { address: walletAddress = "" } = useWallet() || {};
	const [allOwned = {}] = useAllOwnedSafes(walletAddress);
	const allSafeNames = useAppSelector(selectAllAddressBooks);
	const safeItems = _buildSafeItems(allOwned, allSafeNames);
	return useAllSafesGrouped(safeItems);
};
