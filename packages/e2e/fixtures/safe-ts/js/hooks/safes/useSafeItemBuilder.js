import { useCallback } from "../../stubs/react.js";
const EMPTY_OWNED = {};
import { useAppSelector } from "../../store/index.js";
import { selectAllAddedSafes } from "../../store/addedSafesSlice.js";
import { selectAllAddressBooks } from "../../store/addressBookSlice.js";
import { selectAllVisitedSafes } from "../../store/visitedSafesSlice.js";
import { selectUndeployedSafes } from "../../features/counterfactual/public/store/undeployedSafesSlice.js";
import useWallet from "../wallets/useWallet.js";
import useAllOwnedSafes from "./useAllOwnedSafes.js";
import { _buildSafeItem } from "./useAllSafes.js";
/**
* Aggregates the wallet, owners query, and the four Redux slices that
* `_buildSafeItem` requires, and returns a memoized `(chainId, address) => SafeItem`
* builder. Keeps consumers from re-deriving the same 8-arg call.
*/
const useSafeItemBuilder = () => {
	const wallet = useWallet();
	const walletAddress = wallet?.address ?? "";
	const isWalletConnected = walletAddress !== "";
	const [allOwned, ownedError, ownedLoading] = useAllOwnedSafes(walletAddress);
	const allAdded = useAppSelector(selectAllAddedSafes);
	const allUndeployed = useAppSelector(selectUndeployedSafes);
	const allVisitedSafes = useAppSelector(selectAllVisitedSafes);
	const allSafeNames = useAppSelector(selectAllAddressBooks);
	const ownedSafes = allOwned ?? EMPTY_OWNED;
	const buildSafeItem = useCallback((chainId, address) => _buildSafeItem(chainId, address, walletAddress, allAdded, ownedSafes, allUndeployed, allVisitedSafes, allSafeNames), [
		walletAddress,
		allAdded,
		ownedSafes,
		allUndeployed,
		allVisitedSafes,
		allSafeNames
	]);
	return {
		buildSafeItem,
		walletAddress,
		isWalletConnected,
		allOwned: ownedSafes,
		ownedError,
		ownedLoading
	};
};
export default useSafeItemBuilder;
