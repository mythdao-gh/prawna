export const isTxEntry = (item) => item.kind === "transaction";
/** Where the open transaction sits among the rows the table shows, and its neighbours */
export const getNavigation = (ids, activeId) => {
	const index = activeId ? ids.indexOf(activeId) : -1;
	return {
		index,
		count: ids.length,
		previousId: index > 0 ? ids[index - 1] : undefined,
		nextId: index >= 0 && index < ids.length - 1 ? ids[index + 1] : undefined
	};
};
