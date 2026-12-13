export const initialBalancesState = {
	items: [],
	fiatTotal: ""
};
export const createPortfolioBalances = (balances) => ({
	...balances,
	tokensFiatTotal: balances.fiatTotal,
	positionsFiatTotal: "0",
	positions: undefined
});
export const transformPortfolioToBalances = (portfolio) => {
	if (!portfolio) return undefined;
	return {
		items: portfolio.tokenBalances.map((token) => ({
			tokenInfo: {
				...token.tokenInfo,
				logoUri: token.tokenInfo.logoUri || ""
			},
			balance: token.balance,
			fiatBalance: token.balanceFiat || "0",
			fiatConversion: token.price || "0",
			fiatBalance24hChange: token.priceChangePercentage1d
		})),
		fiatTotal: portfolio.totalBalanceFiat,
		tokensFiatTotal: portfolio.totalTokenBalanceFiat,
		positionsFiatTotal: portfolio.totalPositionsBalanceFiat,
		positions: portfolio.positionBalances
	};
};
export const calculateTokensFiatTotal = (items) => {
	const total = items.reduce((sum, item) => sum + parseFloat(item.fiatBalance || "0"), 0);
	return total.toString();
};
