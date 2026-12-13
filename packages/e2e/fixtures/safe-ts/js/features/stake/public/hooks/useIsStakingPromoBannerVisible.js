import useLocalStorage from "../../../../services/local-storage/useLocalStorage.js";
import useSafeInfo from "../../../../hooks/useSafeInfo.js";
import useBalances from "../../../../hooks/useBalances.js";
import useIsStakingBannerEnabled from "./useIsStakingBannerEnabled.js";
export const STAKING_PROMO_BANNER_HIDE_KEY = "hideStakingPromoBanner_v2";
/**
* Visibility for the staking promo banner.
* Visible when the STAKING_PROMO feature flag is enabled, the Safe is activated (deployed, not
* counterfactual), it holds a positive fiat balance, and the user has not dismissed the banner.
*/
const useIsStakingPromoBannerVisible = () => {
	const isStakingPromoEnabled = useIsStakingBannerEnabled();
	const { safe } = useSafeInfo();
	const { balances } = useBalances();
	const [isHidden] = useLocalStorage(STAKING_PROMO_BANNER_HIDE_KEY);
	const hasPositiveBalance = Number(balances.fiatTotal) > 0;
	return isStakingPromoEnabled && safe.deployed && hasPositiveBalance && !isHidden;
};
export default useIsStakingPromoBannerVisible;
