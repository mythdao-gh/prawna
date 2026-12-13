/** Type guard to check if an item is a multichain safe */
export const isSelectableMultiChainSafe = (item) => {
	return "safes" in item && Array.isArray(item.safes);
};
