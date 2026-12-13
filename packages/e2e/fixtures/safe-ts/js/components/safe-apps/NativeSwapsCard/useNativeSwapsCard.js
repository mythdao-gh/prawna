import { useCallback } from "../../../stubs/react.js";
import useLocalStorage from "../../../services/local-storage/useLocalStorage.js";
import useIsSwapFeatureEnabled from "../../../features/swap/public/hooks/useIsSwapFeatureEnabled.js";
export const SWAPS_APP_CARD_STORAGE_KEY = "showSwapsAppCard";
/** Visibility and dismissal for the native swaps promo card. */
export const useNativeSwapsCard = () => {
	const isSwapFeatureEnabled = useIsSwapFeatureEnabled();
	const [isCardVisible = true, setIsCardVisible] = useLocalStorage(SWAPS_APP_CARD_STORAGE_KEY);
	const dismiss = useCallback(() => setIsCardVisible(false), [setIsCardVisible]);
	return {
		isVisible: isSwapFeatureEnabled && isCardVisible,
		dismiss
	};
};
