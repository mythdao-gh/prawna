import { safeFormatUnits, safeParseUnits } from "../@safe-global/utils/utils/formatters.js";
import { useMemo } from "../stubs/react.js";
import useBalances from "./useBalances.js";
import useHiddenTokens from "./useHiddenTokens.js";
import { useAppSelector } from "../store/index.js";
import { selectHideDust } from "../store/settingsSlice.js";
import { DUST_THRESHOLD } from "../config/constants.js";
import useSafeInfo from "./useSafeInfo.js";
import { useNativeTokenDisplay } from "./useNativeTokenDisplay.js";
import { TokenType } from "../@safe-global/store/gateway/types.js";
const PRECISION = 18;
/**
* We have to avoid underflows for too high precisions.
* We only display very few floating points anyway so a precision of 18 should be more than enough.
*/
const truncateNumber = (balance) => {
	const floatingPointPosition = balance.indexOf(".");
	if (floatingPointPosition < 0) {
		return balance;
	}
	const currentPrecision = balance.length - floatingPointPosition - 1;
	return currentPrecision < PRECISION ? balance : balance.slice(0, floatingPointPosition + PRECISION + 1);
};
export const filterHiddenTokens = (items, hiddenAssets) => items.filter((balanceItem) => !hiddenAssets.includes(balanceItem.tokenInfo.address));
const filterDustTokens = (items, hideDust) => {
	if (!hideDust) return items;
	return items.filter((balanceItem) => Number(balanceItem.fiatBalance) >= DUST_THRESHOLD);
};
const getVisibleFiatTotal = (balances, hiddenAssets) => {
	return safeFormatUnits(balances.items.reduce((acc, balanceItem) => {
		if (hiddenAssets.includes(balanceItem.tokenInfo.address)) {
			return acc - BigInt(safeParseUnits(truncateNumber(balanceItem.fiatBalance), PRECISION) ?? 0);
		}
		return acc;
	}, BigInt(balances.fiatTotal === "" ? 0 : safeParseUnits(truncateNumber(balances.fiatTotal), PRECISION) ?? 0)).toString(), PRECISION);
};
const getVisibleTokensFiatTotal = (balances, hiddenAssets) => {
	if (!balances.tokensFiatTotal) {
		return undefined;
	}
	return safeFormatUnits(balances.items.reduce((acc, balanceItem) => {
		if (hiddenAssets.includes(balanceItem.tokenInfo.address)) {
			return acc - BigInt(safeParseUnits(truncateNumber(balanceItem.fiatBalance), PRECISION) ?? 0);
		}
		return acc;
	}, BigInt(safeParseUnits(truncateNumber(balances.tokensFiatTotal), PRECISION) ?? 0)).toString(), PRECISION);
};
export const useVisibleBalances = () => {
	const { safe } = useSafeInfo();
	const data = useBalances();
	const hiddenTokens = useHiddenTokens();
	// Disable dust filtering for counterfactual safes
	const hideDust = useAppSelector(selectHideDust) && safe.deployed;
	const { showNativeInBalances } = useNativeTokenDisplay();
	return useMemo(() => {
		let items = filterHiddenTokens(data.balances.items, hiddenTokens);
		if (!showNativeInBalances) {
			items = items.filter((item) => item.tokenInfo.type !== TokenType.NATIVE_TOKEN);
		}
		const visibleItems = filterDustTokens(items, hideDust);
		return {
			...data,
			balances: {
				...data.balances,
				items: visibleItems,
				fiatTotal: data.balances.fiatTotal ? getVisibleFiatTotal(data.balances, hiddenTokens) : "",
				tokensFiatTotal: data.balances.tokensFiatTotal ? getVisibleTokensFiatTotal(data.balances, hiddenTokens) : undefined,
				positionsFiatTotal: data.balances.positionsFiatTotal
			}
		};
	}, [
		data,
		hiddenTokens,
		hideDust,
		showNativeInBalances
	]);
};
