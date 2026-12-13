import { getReadablePositionType } from "../../../../@safe-global/utils/features/positions/index.js";
import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
import { safeFormatUnits } from "../../../../@safe-global/utils/utils/formatters.js";
export const NO_ASSETS_FILTERS = {
	safes: [],
	chainIds: []
};
export const toAssetsKey = (chainId, address) => `${chainId}:${address.toLowerCase()}`;
export const toAssetsSafes = (safeItems) => {
	const byAddress = new Map();
	for (const { chainId, address } of safeItems) {
		const key = address.toLowerCase();
		const safe = byAddress.get(key) ?? {
			address,
			chainIds: []
		};
		if (!safe.chainIds.includes(chainId)) safe.chainIds.push(chainId);
		byAddress.set(key, safe);
	}
	return [...byAddress.values()];
};
export const hasAssetsFilters = (filters) => filters.safes.length > 0 || filters.chainIds.length > 0;
export const filterAssetsSafes = (safes, filters) => safes.filter(({ address }) => filters.safes.length === 0 || filters.safes.some((safe) => sameAddress(safe, address))).map((safe) => filters.chainIds.length === 0 ? safe : {
	...safe,
	chainIds: safe.chainIds.filter((chainId) => filters.chainIds.includes(chainId))
}).filter(({ chainIds }) => chainIds.length > 0);
const toNumber = (value) => {
	const number = Number(value);
	return Number.isFinite(number) ? number : 0;
};
const toChange = (value) => {
	if (value === null || value === undefined || value === "") return undefined;
	const number = Number(value);
	return Number.isFinite(number) ? number : undefined;
};
const toUnits = (balance) => {
	try {
		return BigInt(balance);
	} catch {
		return 0n;
	}
};
// Only native and trusted tokens are summed by symbol: anyone can deploy a token called USDC
const tokenKey = (chainId, tokenInfo, isTrustedList) => {
	const isTrusted = tokenInfo.type === "NATIVE_TOKEN" || (tokenInfo.trusted ?? isTrustedList);
	return isTrusted ? tokenInfo.symbol.toUpperCase() : `${chainId}:${tokenInfo.address.toLowerCase()}`;
};
export const toHoldings = (safeAddress, chainId, balances, protocols, isTrustedList) => {
	const prefix = toAssetsKey(chainId, safeAddress);
	const tokens = (balances?.items ?? []).filter((item) => item.balance !== "0").map((item) => ({
		id: `${prefix}:token:${item.tokenInfo.address}`,
		safeAddress,
		chainId,
		assetKey: tokenKey(chainId, item.tokenInfo, isTrustedList),
		name: item.tokenInfo.name,
		symbol: item.tokenInfo.symbol,
		logoUri: item.tokenInfo.logoUri || undefined,
		isPosition: false,
		type: "Token",
		amount: toUnits(item.balance),
		decimals: item.tokenInfo.decimals ?? 0,
		fiat: toNumber(item.fiatBalance),
		change: toChange(item.fiatBalance24hChange)
	}));
	const positions = (protocols ?? []).flatMap((protocol) => protocol.items.flatMap((group, groupIndex) => group.items.map((position, index) => ({
		id: `${prefix}:position:${protocol.protocol}:${groupIndex}:${index}:${position.tokenInfo.address}`,
		safeAddress,
		chainId,
		assetKey: position.tokenInfo.symbol.toUpperCase(),
		name: position.tokenInfo.name,
		symbol: position.tokenInfo.symbol,
		logoUri: position.tokenInfo.logoUri || undefined,
		isPosition: true,
		type: getReadablePositionType(position.position_type),
		protocol: protocol.protocol_metadata.name,
		// A loan's balance is what is owed, so it takes away from the asset as its value does
		amount: (position.position_type === "loan" ? -1n : 1n) * toUnits(position.balance),
		decimals: position.tokenInfo.decimals ?? 0,
		fiat: toNumber(position.fiatBalance),
		change: toChange(position.fiatBalance24hChange)
	}))));
	return [...tokens, ...positions];
};
export const summarizeHoldings = (holdings) => holdings.reduce((sum, { isPosition, fiat }) => isPosition ? {
	...sum,
	positions: sum.positions + fiat
} : {
	...sum,
	tokens: sum.tokens + fiat
}, {
	tokens: 0,
	positions: 0
});
/** Whether the shown networks are still loading, and whether some failed and are left out */
export const aggregateReports = (reports) => ({
	isLoading: reports.some((report) => !report || report.state === "pending" || report.state === "loading"),
	loadingCount: reports.filter((report) => !report || report.state === "pending" || report.state === "loading").length,
	isPartial: reports.some((report) => !!report && (report.state === "error" || report.state === "unsupported" || !!report.isPartial))
});
/** Keeps the holdings whose asset, protocol, Safe or network contains every word of the search */
export const searchHoldings = (holdings, search, describe) => {
	const words = search.toLowerCase().split(/\s+/).filter(Boolean);
	if (words.length === 0) return holdings;
	return holdings.filter((holding) => {
		const text = [
			holding.name,
			holding.symbol,
			holding.type,
			holding.protocol ?? "",
			holding.safeAddress,
			...describe(holding)
		].join(" ").toLowerCase();
		return words.every((word) => text.includes(word));
	});
};
const byKey = (items, keyOf) => {
	const map = new Map();
	for (const item of items) {
		const key = keyOf(item);
		map.set(key, [...map.get(key) ?? [], item]);
	}
	return map;
};
const sumFiat = (items) => items.reduce((total, item) => total + item.fiat, 0);
// The same asset can have other decimals on another network, so amounts are scaled to the largest
const sumAmount = (items) => {
	const decimals = Math.max(0, ...items.map((item) => item.decimals));
	const total = items.reduce((acc, item) => acc + item.amount * 10n ** BigInt(decimals - item.decimals), 0n);
	return safeFormatUnits(total, decimals);
};
const unique = (values) => [...new Set(values)];
const toSafeShares = (items) => [...byKey(items, (item) => item.safeAddress.toLowerCase()).values()].map((safeItems) => ({
	safeAddress: safeItems[0].safeAddress,
	chainIds: unique(safeItems.map((item) => item.chainId)),
	amount: sumAmount(safeItems),
	fiat: sumFiat(safeItems)
})).sort((a, b) => b.fiat - a.fiat);
const weightedChange = (items) => {
	const withChange = items.filter((item) => item.change !== undefined);
	const weight = withChange.reduce((total, item) => total + Math.abs(item.fiat), 0);
	if (withChange.length === 0) return undefined;
	if (weight === 0) return withChange[0].change;
	return withChange.reduce((total, item) => total + (item.change ?? 0) * Math.abs(item.fiat), 0) / weight;
};
// Holdings without a price come with no value: leave them out, or they would pull the average down
const priceOf = (items) => {
	const priced = items.filter((item) => item.fiat !== 0);
	const amount = Number(sumAmount(priced));
	return priced.length === 0 || amount === 0 ? undefined : Math.abs(sumFiat(priced) / amount);
};
const toRow = (id, items) => {
	const [first] = [...items].sort((a, b) => b.fiat - a.fiat);
	return {
		id,
		assetKey: first.assetKey,
		name: first.name,
		symbol: first.symbol,
		logoUri: first.logoUri ?? items.find((item) => item.logoUri)?.logoUri,
		type: first.type,
		protocol: first.protocol,
		chainIds: unique(items.map((item) => item.chainId)),
		safes: toSafeShares(items),
		amount: sumAmount(items),
		fiat: sumFiat(items),
		change: weightedChange(items),
		price: priceOf(items)
	};
};
// Tokens and each kind of position stay apart, so staked ETH isn't summed into the wallet's ETH
const rowKey = (holding) => [
	holding.assetKey,
	holding.type,
	holding.protocol ?? ""
].join("|");
/** Tokens, then positions, each asset summed across Safes and networks, highest value first */
export const groupHoldings = (holdings) => ["tokens", "positions"].map((id) => {
	const items = holdings.filter((holding) => holding.isPosition === (id === "positions"));
	return {
		id,
		rows: [...byKey(items, rowKey).entries()].map(([key, rowItems]) => toRow(`${id}:${key}`, rowItems)).sort((a, b) => b.fiat - a.fiat),
		chainIds: unique(items.map((item) => item.chainId)),
		fiat: sumFiat(items)
	};
}).filter((group) => group.rows.length > 0);
