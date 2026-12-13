import { useCallback, useState } from "../../../stubs/react.js";
import useBalances from "../../../hooks/useBalances.js";
import useChainId from "../../../hooks/useChainId.js";
import useHiddenTokens from "../../../hooks/useHiddenTokens.js";
import { useVisibleBalances } from "../../../hooks/useVisibleBalances.js";
import { useAppDispatch } from "../../../store/index.js";
import { setHiddenTokensForChain } from "../../../store/settingsSlice.js";
export const useHideAssets = (closeDialog) => {
	const dispatch = useAppDispatch();
	const chainId = useChainId();
	const { balances } = useBalances();
	const [assetsToHide, setAssetsToHide] = useState([]);
	const [assetsToUnhide, setAssetsToUnhide] = useState([]);
	const hiddenAssets = useHiddenTokens();
	const toggleAsset = useCallback((address) => {
		if (assetsToHide.includes(address)) {
			setAssetsToHide(assetsToHide.filter((asset) => asset !== address));
			return;
		}
		if (assetsToUnhide.includes(address)) {
			setAssetsToUnhide(assetsToUnhide.filter((asset) => asset !== address));
			return;
		}
		const assetIsHidden = hiddenAssets.includes(address);
		if (!assetIsHidden) {
			setAssetsToHide(assetsToHide.concat(address));
		} else {
			setAssetsToUnhide(assetsToUnhide.concat(address));
		}
	}, [
		assetsToHide,
		assetsToUnhide,
		hiddenAssets
	]);
	/**
	* Unhide all assets which are included in the current Safe's balance.
	*/
	const deselectAll = useCallback(() => {
		setAssetsToHide([]);
		setAssetsToUnhide([...hiddenAssets.filter((asset) => balances.items.some((item) => item.tokenInfo.address === asset))]);
	}, [hiddenAssets, balances]);
	// Assets are selected if they are either hidden or marked for hiding
	const isAssetSelected = useCallback((address) => hiddenAssets.includes(address) && !assetsToUnhide.includes(address) || assetsToHide.includes(address), [
		assetsToHide,
		assetsToUnhide,
		hiddenAssets
	]);
	const cancel = useCallback(() => {
		setAssetsToHide([]);
		setAssetsToUnhide([]);
		closeDialog();
	}, [closeDialog]);
	const saveChanges = useCallback(() => {
		const newHiddenAssets = [...hiddenAssets.filter((asset) => !assetsToUnhide.includes(asset)), ...assetsToHide];
		dispatch(setHiddenTokensForChain({
			chainId,
			assets: newHiddenAssets
		}));
		cancel();
	}, [
		assetsToHide,
		assetsToUnhide,
		chainId,
		dispatch,
		hiddenAssets,
		cancel
	]);
	return {
		saveChanges,
		cancel,
		toggleAsset,
		isAssetSelected,
		deselectAll
	};
};
export const useVisibleAssets = () => {
	const { balances } = useVisibleBalances();
	return balances.items;
};
