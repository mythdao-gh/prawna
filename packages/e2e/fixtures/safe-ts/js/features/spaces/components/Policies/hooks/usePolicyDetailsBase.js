import { useMemo } from "../../../../../stubs/react.js";
import { sameAddress } from "../../../../../@safe-global/utils/utils/addresses.js";
import useConnectWallet from "../../../../../components/common/ConnectWallet/useConnectWallet.js";
import { flattenSafeItems } from "../../../../../hooks/safes/useAllSafesGrouped.js";
import { useMergedAddressBooks } from "../../../../../hooks/useAllAddressBooks.js";
import useWallet from "../../../../../hooks/wallets/useWallet.js";
import { useSpaceSafes } from "../../../public/hooks/useSpaceSafes.js";
/** Ownership comes from the Space's own safes, already loaded, so opening a panel costs no request. */
export const usePolicyDetailsBase = ({ chainId, address: safeAddress }, namedAddresses) => {
	const addressBook = useMergedAddressBooks(chainId);
	const wallet = useWallet();
	const onConnectWallet = useConnectWallet();
	const { allSafes } = useSpaceSafes();
	const isSigner = useMemo(() => flattenSafeItems(allSafes).some((item) => item.chainId === chainId && sameAddress(item.address, safeAddress) && !item.isReadOnly), [
		allSafes,
		chainId,
		safeAddress
	]);
	// Counterparties are named from the Space book alone, so every member reads the same policy; the
	// Safe's own name stays merged, to match the row.
	const names = useMemo(() => {
		const named = [];
		for (const address of namedAddresses) {
			const name = addressBook.getFromSpace(address, chainId)?.name;
			if (name) named.push([address, name]);
		}
		return Object.fromEntries(named);
	}, [
		namedAddresses,
		addressBook,
		chainId
	]);
	return {
		viewer: {
			address: wallet?.address,
			isSigner
		},
		safe: {
			address: safeAddress,
			name: addressBook.get(safeAddress, chainId)?.name
		},
		names,
		onConnectWallet
	};
};
