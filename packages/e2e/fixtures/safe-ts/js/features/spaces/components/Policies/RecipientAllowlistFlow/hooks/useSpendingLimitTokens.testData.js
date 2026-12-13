/** A settled `useSpendingLimitTokens` result: these tokens, nothing loading or failing. */
export const spendingLimitTokensResult = (tokens = [], overrides = {}) => ({
	tokens,
	isLoading: false,
	isError: false,
	refetch: jest.fn(),
	...overrides
});
