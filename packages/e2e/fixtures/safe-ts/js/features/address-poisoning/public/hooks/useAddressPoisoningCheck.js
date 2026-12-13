import { useMemo } from "../../../../stubs/react.js";
import { getAddress } from "../../../../stubs/ethers.js";
import { useAppSelector } from "../../../../store/index.js";
import { selectAllAddressBooks } from "../../../../store/addressBookSlice.js";
import useChainId from "../../../../hooks/useChainId.js";
import { useHasFeature } from "../../../../hooks/useChains.js";
import { FEATURES } from "../../../../@safe-global/utils/utils/chains.js";
import { selectAccountAnchorAddresses, selectAnchorIndex } from "../store/anchorIndex.js";
const findName = (addressBook, address) => Object.entries(addressBook ?? {}).find(([saved]) => saved.toLowerCase() === address)?.[1] || undefined;
/** The name on the current chain, else on any chain — the anchors themselves are cross-chain. */
const findSavedName = (addressBooks, chainId, address) => findName(addressBooks[chainId], address) ?? Object.values(addressBooks).map((addressBook) => findName(addressBook, address)).find(Boolean);
/** The saved contact or account Safe that `address` looks like; undefined if none, itself saved, or partial. */
const useAddressPoisoningCheck = (address) => {
	const isEnabled = useHasFeature(FEATURES.ADDRESS_POISONING_PROTECTION);
	const chainId = useChainId();
	const anchorIndex = useAppSelector(selectAnchorIndex);
	const accountAnchors = useAppSelector(selectAccountAnchorAddresses);
	const addressBooks = useAppSelector(selectAllAddressBooks);
	return useMemo(() => {
		if (!isEnabled || !address) return undefined;
		const match = anchorIndex.query(address);
		if (!match) return undefined;
		const saved = `0x${match.anchor}`;
		return {
			address: getAddress(saved),
			name: findSavedName(addressBooks, chainId, saved),
			source: accountAnchors.has(saved) ? "accounts" : "addressBook"
		};
	}, [
		isEnabled,
		address,
		anchorIndex,
		accountAnchors,
		addressBooks,
		chainId
	]);
};
export default useAddressPoisoningCheck;
