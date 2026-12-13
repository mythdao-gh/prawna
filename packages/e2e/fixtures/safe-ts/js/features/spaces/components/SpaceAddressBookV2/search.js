/** Keeps the items with a field that contains the query, ignoring case and surrounding spaces. */
const searchBy = (items, query, fieldsOf) => {
	const needle = query.trim().toLowerCase();
	if (!needle) return items;
	return items.filter((item) => fieldsOf(item).some((field) => field?.toLowerCase().includes(needle)));
};
export const searchContacts = (contacts, query) => searchBy(contacts, query, (contact) => [
	contact.name,
	contact.address,
	...(contact.tags ?? []).map((tag) => tag.name)
]);
export const searchSuggestions = (suggestions, query) => searchBy(suggestions, query, (item) => [
	item.suggestedName,
	item.address,
	...item.reason.safes
]);
export const searchPendingRequests = (requests, query) => searchBy(requests, query, (request) => [
	request.name,
	request.address,
	request.requestedBy
]);
/** A contact must have every selected tag. */
export const filterByTags = (contacts, tagIds) => tagIds.length === 0 ? contacts : contacts.filter((contact) => tagIds.every((id) => contact.tags?.some((tag) => tag.id === id)));
