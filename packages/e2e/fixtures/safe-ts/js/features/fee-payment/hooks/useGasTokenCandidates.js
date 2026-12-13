import { useMemo } from "../../../stubs/react.js";
import { skipToken } from "../../../stubs/@reduxjs__toolkit__query.js";
import { useTrustedTokenBalances } from "../../../hooks/loadables/useTrustedTokenBalances.js";
import { useCurrentChain } from "../../../hooks/useChains.js";
import useSafeInfo from "../../../hooks/useSafeInfo.js";
import { useGetGasTokensQuery } from "../../../store/api/gateway/index.js";
import { ZERO_ADDRESS } from "../../../@safe-global/utils/utils/constants.js";
import { sameAddress } from "../../../@safe-global/utils/utils/addresses.js";
import { isPayFromSafeAvailable } from "../public/utils/isPayFromSafeAvailable.js";
const parseFiatBalance = (fiatBalance) => {
	const value = Number(fiatBalance);
	return Number.isFinite(value) ? value : 0;
};
// Some chains return the native token with a non-zero address (POL on Polygon).
const isNativeBalance = ({ tokenInfo }) => tokenInfo.type === "NATIVE_TOKEN" || sameAddress(tokenInfo.address, ZERO_ADDRESS);
const nativeFirstThenByFiat = (a, z) => {
	const aNative = isNativeBalance(a);
	if (aNative !== isNativeBalance(z)) return aNative ? -1 : 1;
	return parseFiatBalance(z.fiatBalance) - parseFiatBalance(a.fiatBalance);
};
// The native token is not in the gas tokens list: the fee service accepts it on every chain.
export const useGasTokenCandidates = (tx) => {
	const [balances] = useTrustedTokenBalances();
	const { safe } = useSafeInfo();
	const chain = useCurrentChain();
	const { data: gasTokens } = useGetGasTokensQuery(isPayFromSafeAvailable(chain) ? { chainId: chain.chainId } : skipToken);
	const candidates = useMemo(() => {
		if (!tx || !balances?.items || !chain?.chainId || safe.threshold <= 0) return [];
		const canPayGas = (balance) => isNativeBalance(balance) || (gasTokens ?? []).some((gasToken) => sameAddress(gasToken.address, balance.tokenInfo.address));
		// The TX Service native logo can fail to load in the IframeIcon sandbox.
		const logoOf = (balance) => isNativeBalance(balance) ? chain.nativeCurrency.logoUri ?? balance.tokenInfo.logoUri : balance.tokenInfo.logoUri;
		return balances.items.filter((balance) => BigInt(balance.balance) > 0n && canPayGas(balance)).sort(nativeFirstThenByFiat).map((balance) => ({
			address: balance.tokenInfo.address,
			symbol: balance.tokenInfo.symbol,
			logoUri: logoOf(balance),
			decimals: balance.tokenInfo.decimals,
			fiatBalance: balance.fiatBalance
		}));
	}, [
		tx,
		balances,
		chain?.chainId,
		chain?.nativeCurrency.logoUri,
		safe.threshold,
		gasTokens
	]);
	return {
		candidates,
		defaultAddress: candidates[0]?.address,
		hasGasTokenList: gasTokens !== undefined
	};
};
