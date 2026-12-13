import { TokenType } from "../@safe-global/store/gateway/types.js";
import { ZERO_ADDRESS } from "../@safe-global/utils/utils/constants.js";
import { sameAddress } from "../@safe-global/utils/utils/addresses.js";
import { formatVisualAmount, shortenAddress } from "../@safe-global/utils/utils/formatters.js";
export const toPopularToken = (token) => ({
	symbol: token.symbol,
	name: token.name,
	address: token.address,
	decimals: token.decimals,
	logoUri: token.logoUri
});
export const toCustomTokenOption = (token) => ({
	...toPopularOption(token),
	group: "custom",
	untrusted: !token.trusted
});
const toHeldOption = (balance) => ({
	address: balance.tokenInfo.address,
	symbol: balance.tokenInfo.symbol,
	name: balance.tokenInfo.name,
	decimals: balance.tokenInfo.decimals,
	logoUri: balance.tokenInfo.logoUri || undefined,
	group: "held",
	balance: balance.balance,
	fiatBalance: balance.fiatBalance,
	fiatConversion: balance.fiatConversion
});
const toPopularOption = (token) => ({
	address: token.address,
	symbol: token.symbol,
	name: token.name,
	decimals: token.decimals,
	logoUri: token.logoUri || undefined,
	group: "popular"
});
const byFiatDescThenSymbol = (a, b) => {
	const fiatDiff = Number(b.fiatBalance ?? 0) - Number(a.fiatBalance ?? 0);
	return fiatDiff !== 0 ? fiatDiff : a.symbol.localeCompare(b.symbol);
};
/** Zero balances are kept so a limit can be set before funding; held wins on a duplicate address. */
export const buildTokenOptions = ({ balances, popular, native, showNative = true, extra = [] }) => {
	const held = (balances ?? []).filter((balance) => balance.tokenInfo.type !== TokenType.ERC721).filter((balance) => showNative || balance.tokenInfo.type !== TokenType.NATIVE_TOKEN).map(toHeldOption).sort(byFiatDescThenSymbol);
	const candidates = [...native ? [{
		...native,
		address: ZERO_ADDRESS
	}] : [], ...popular];
	// Native first, then the popular table's own order — product-defined, so it is never sorted here.
	const popularOptions = candidates.filter((candidate) => !held.some((option) => sameAddress(option.address, candidate.address))).map(toPopularOption);
	const listed = [...held, ...popularOptions];
	const extras = extra.filter((token) => !listed.some((option) => sameAddress(option.address, token.address)));
	return [
		...held,
		...extras,
		...popularOptions
	];
};
export const findTokenOption = (options, address) => address ? options.find((option) => sameAddress(option.address, address)) : undefined;
/** What the input shows for a selected option: symbol, else name, else the shortened address. */
export const tokenOptionLabel = (option) => option.symbol || option.name || shortenAddress(option.address);
/** "1.5 USDC" for an option with a known balance, else undefined. */
export const tokenBalanceLabel = (option) => option?.balance === undefined ? undefined : `${formatVisualAmount(option.balance, option.decimals)} ${tokenOptionLabel(option)}`;
/** The balances API's token shape, which the spending limit loader and review screens read. */
export const toTokenInfo = (option) => {
	const info = {
		address: option.address,
		decimals: option.decimals,
		symbol: option.symbol,
		name: option.name,
		logoUri: option.logoUri ?? ""
	};
	return sameAddress(option.address, ZERO_ADDRESS) ? {
		...info,
		type: "NATIVE_TOKEN"
	} : {
		...info,
		type: "ERC20"
	};
};
