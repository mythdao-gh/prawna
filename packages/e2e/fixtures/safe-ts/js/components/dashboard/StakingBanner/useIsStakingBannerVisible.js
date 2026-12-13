import useBalances from "../../../hooks/useBalances.js";
import useIsStakingPromoEnabled from "../../../features/stake/public/hooks/useIsStakingBannerEnabled.js";
import { useSanctionedAddress } from "../../../hooks/useSanctionedAddress.js";
import { useMemo } from "../../../stubs/react.js";
import { formatUnits } from "../../../stubs/ethers.js";
import { TokenType } from "../../../@safe-global/store/gateway/types.js";
const MIN_NATIVE_TOKEN_BALANCE = 32;
const useIsStakingBannerVisible = () => {
	const { balances } = useBalances();
	const isStakingBannerEnabled = useIsStakingPromoEnabled();
	const sanctionedAddress = useSanctionedAddress(isStakingBannerEnabled);
	const nativeTokenBalance = useMemo(() => balances.items.find((balance) => balance.tokenInfo.type === TokenType.NATIVE_TOKEN), [balances.items]);
	const hasSufficientFunds = nativeTokenBalance != null && Number(formatUnits(nativeTokenBalance.balance, nativeTokenBalance.tokenInfo.decimals ?? 0)) >= MIN_NATIVE_TOKEN_BALANCE;
	return isStakingBannerEnabled && !Boolean(sanctionedAddress) && hasSufficientFunds;
};
export default useIsStakingBannerVisible;
