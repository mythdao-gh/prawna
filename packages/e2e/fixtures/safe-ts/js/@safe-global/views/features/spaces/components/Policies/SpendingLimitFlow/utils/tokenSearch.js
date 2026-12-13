/** Case-insensitive substring match on symbol, name or address. Empty query matches everything. */
export const matchesTokenQuery = (option, query) => {
	const needle = query.trim().toLowerCase();
	if (!needle) return true;
	return option.symbol.toLowerCase().includes(needle) || option.name.toLowerCase().includes(needle) || option.address.toLowerCase().includes(needle);
};
