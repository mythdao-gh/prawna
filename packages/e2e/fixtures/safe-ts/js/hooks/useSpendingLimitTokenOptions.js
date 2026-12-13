import { useMemo } from "../stubs/react.js";
import { useBalancesGetBalancesV1Query } from "../@safe-global/store/gateway/AUTO_GENERATED/balances.js";
import { useTokensGetTokensV1Query } from "../@safe-global/store/gateway/AUTO_GENERATED/tokens.js";
import { getNativeTokenDisplay } from "../@safe-global/utils/utils/chains.js";
import { useAppSelector } from "../store/index.js";
import { selectCurrency } from "../store/settingsSlice.js";
import useChainId from "./useChainId.js";
import useSafeInfo from "./useSafeInfo.js";
import { useChain } from "./useChains.js";
import { useTokenListSetting } from "./loadables/useLoadBalances.js";
import { getPopularTokenAddresses } from "../@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/popularTokens.js";
import { buildTokenOptions, toPopularToken } from "../utils/tokenOptions.js";
import { useCustomTokens } from "../components/common/CustomTokensProvider.js";
export const buildIdentityKey = (chainId, safeAddress) => safeAddress ? `${chainId}:${safeAddress}` : "";
const noop = () => {};
/**
* @param extraTokens - Tokens to keep selectable whichever lists the queries return, such as an
*   existing limit's token in the edit flow. Pass nothing elsewhere.
*
* @remarks
* Held tokens come from the Transaction Service balances endpoint, not the portfolio one: only it
* returns zero balances.
*/
const useSpendingLimitTokenOptions = (extraTokens = []) => {
	const chainId = useChainId();
	const { safe, safeAddress } = useSafeInfo();
	const chain = useChain(chainId);
	const currency = useAppSelector(selectCurrency);
	const trusted = useTokenListSetting();
	// `useChainId` can flip a render before `useSafeInfo` catches up — see useLoadSafeInfo's `isStoredSafeValid`.
	const identityMatchesChain = safe.chainId === chainId;
	// The Transaction Service has no balances for an undeployed Safe.
	const hasValidSafe = Boolean(safeAddress) && safe.deployed && identityMatchesChain;
	const skip = !hasValidSafe || trusted === undefined;
	const { currentData, isLoading, isFetching, isError, refetch } = useBalancesGetBalancesV1Query({
		chainId,
		safeAddress,
		fiatCode: currency,
		trusted
	}, { skip });
	const popularAddresses = getPopularTokenAddresses(chainId);
	const hasPopular = popularAddresses.length > 0;
	const { currentData: popularData, isLoading: popularIsLoading, isFetching: popularIsFetching, isError: popularIsError, refetch: refetchPopular } = useTokensGetTokensV1Query({
		chainId,
		addresses: popularAddresses.join(",")
	}, { skip: !hasPopular });
	// Default to showing it while the chain config loads, as useCounterfactualBalances does.
	const showNative = chain ? getNativeTokenDisplay(chain).showNativeInBalances : true;
	const native = useMemo(() => {
		if (!chain || !showNative) return undefined;
		const { symbol, name, decimals, logoUri } = chain.nativeCurrency;
		return {
			symbol,
			name,
			decimals,
			logoUri
		};
	}, [chain, showNative]);
	const popular = useMemo(() => (popularData ?? []).filter((token) => token.type !== "ERC721").map(toPopularToken), [popularData]);
	const customTokens = useCustomTokens(chainId);
	const extra = [...extraTokens, ...customTokens];
	// A new array every render at the call sites, so key on the addresses rather than the reference.
	const extraKey = extra.map((token) => token.address).join(",");
	const options = useMemo(
		() => buildTokenOptions({
			balances: currentData?.items,
			popular,
			native,
			showNative,
			extra
		}),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[
			currentData,
			popular,
			native,
			showNative,
			extraKey
		]
	);
	return {
		options,
		// Report loading while `trusted` resolves, so the popular-only list does not flash first.
		isLoading: hasValidSafe && (trusted === undefined || currentData === undefined && (isLoading || isFetching)),
		isError: !skip && isError,
		refetch,
		// Only the loading flag is guarded on `popularData`: a background refetch must not flash skeletons
		// over a list that is already on screen, but a failed one must still surface, stale data or not.
		isPopularLoading: hasPopular && popularData === undefined && (popularIsLoading || popularIsFetching),
		isPopularError: hasPopular && popularIsError,
		refetchPopular: hasPopular ? refetchPopular : noop,
		identityKey: identityMatchesChain ? buildIdentityKey(chainId, safeAddress) : ""
	};
};
export default useSpendingLimitTokenOptions;
