import useIsOnlySpendingLimitBeneficiary from "../../../../features/spending-limits/public/hooks/useIsOnlySpendingLimitBeneficiary.js";
import useSpendingLimit from "../../../../features/spending-limits/public/hooks/useSpendingLimit.js";
import useSpendingLimits from "../../../../features/spending-limits/public/hooks/useSpendingLimits.js";
import useWallet from "../../../../hooks/wallets/useWallet.js";
import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
import { useTrustedTokenBalances } from "../../../../hooks/loadables/useTrustedTokenBalances.js";
import useHiddenTokens from "../../../../hooks/useHiddenTokens.js";
import { useMemo } from "../../../../stubs/react.js";
import { useNativeTokenDisplay } from "../../../../hooks/useNativeTokenDisplay.js";
import { TokenType } from "../../../../@safe-global/store/gateway/types.js";
import { useSafeScope } from "../../../../@safe-global/views/components/tx-flow/safe-scope/context.js";
export const MAX_RECIPIENTS = 10;
export const useTokenAmount = (selectedToken) => {
	const spendingLimit = useSpendingLimit(selectedToken?.tokenInfo);
	const spendingLimitAmount = BigInt(spendingLimit?.amount || 0) - BigInt(spendingLimit?.spent || 0);
	const totalAmount = BigInt(selectedToken?.balance || 0);
	return {
		totalAmount,
		spendingLimitAmount
	};
};
const filterHiddenTokens = (items, hiddenAssets) => items.filter((balanceItem) => !hiddenAssets.includes(balanceItem.tokenInfo.address));
/** The tokens the wallet may send; `loading` until the balances and the spending limits are read. */
export const useVisibleTokens = () => {
	const isOnlySpendingLimitBeneficiary = useIsOnlySpendingLimitBeneficiary();
	const [balances] = useTrustedTokenBalances();
	const { spendingLimits, loading: spendingLimitsLoading } = useSpendingLimits();
	const wallet = useWallet();
	const hiddenTokens = useHiddenTokens();
	const { showNativeInBalances } = useNativeTokenDisplay();
	const isScoped = !!useSafeScope();
	const tokens = useMemo(() => {
		if (!balances) {
			return [];
		}
		let items = filterHiddenTokens(balances.items, hiddenTokens);
		if (!showNativeInBalances) {
			items = items.filter((item) => item.tokenInfo.type !== TokenType.NATIVE_TOKEN);
		}
		if (isOnlySpendingLimitBeneficiary && !isScoped) {
			return items.filter(({ tokenInfo }) => {
				return spendingLimits.some(({ beneficiary, token }) => {
					return sameAddress(beneficiary, wallet?.address) && sameAddress(tokenInfo.address, token.address);
				});
			});
		}
		return items;
	}, [
		balances,
		hiddenTokens,
		showNativeInBalances,
		isOnlySpendingLimitBeneficiary,
		isScoped,
		spendingLimits,
		wallet?.address
	]);
	return {
		tokens,
		loading: !balances || spendingLimitsLoading
	};
};
