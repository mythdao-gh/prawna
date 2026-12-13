export const calculateProgress = (items) => {
	const totalNumberOfItems = items.length;
	const completedItems = items.filter((item) => item);
	return Math.round(completedItems.length / totalNumberOfItems * 100);
};
