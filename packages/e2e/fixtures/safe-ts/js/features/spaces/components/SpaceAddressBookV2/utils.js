import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
import { toChainInfos } from "../../utils.js";
export const toWorkspaceContacts = (items, tags, configs, resolveMemberName) => {
	const tagById = new Map(tags.map(({ id, name, color }) => [id, {
		id,
		name,
		color
	}]));
	return items.map((item) => ({
		address: item.address,
		name: item.name,
		chains: toChainInfos(item.chainIds, configs),
		addedBy: resolveMemberName(item.createdByUserId) || item.createdBy || undefined,
		tags: item.tagIds.flatMap((id) => tagById.get(id) ?? [])
	}));
};
export const toPendingRequests = (requests, workspaceItems, configs, resolveMemberName) => {
	const workspaceAddresses = new Set(workspaceItems.map((item) => item.address.toLowerCase()));
	return requests.map((request) => ({
		id: request.id,
		address: request.address,
		name: request.name,
		chains: toChainInfos(request.chainIds, configs),
		requestedBy: resolveMemberName(request.requestedByUserId) || request.requestedBy || undefined,
		isInWorkspace: workspaceAddresses.has(request.address.toLowerCase())
	}));
};
/** The names of the given tags, in that order; an id the workspace no longer has is left out. */
export const tagNamesOf = (tagIds, tags) => tagIds.flatMap((id) => tags.find((tag) => tag.id === id)?.name ?? []);
/** This browser's contacts, one per address across chains; those the workspace already has go last. */
export const toLocalContacts = (localBooks, workspaceItems, configs) => {
	const byAddress = new Map();
	for (const [chainId, book] of Object.entries(localBooks)) {
		for (const [address, name] of Object.entries(book)) {
			const key = address.toLowerCase();
			const existing = byAddress.get(key);
			if (existing) existing.chainIds.add(chainId);
			else byAddress.set(key, {
				address,
				name,
				chainIds: new Set([chainId])
			});
		}
	}
	const shared = new Set(workspaceItems.map((item) => item.address.toLowerCase()));
	return Array.from(byAddress.values()).map(({ address, name, chainIds }) => ({
		address,
		name,
		chains: toChainInfos(Array.from(chainIds), configs),
		isShared: shared.has(address.toLowerCase())
	})).sort((a, b) => Number(a.isShared) - Number(b.isShared));
};
export const storedKeysOf = (localBooks, address, chainIds = Object.keys(localBooks)) => chainIds.flatMap((chainId) => Object.keys(localBooks[chainId] ?? {}).filter((key) => sameAddress(key, address)).map((key) => ({
	chainId,
	address: key
})));
/** After a save, the other casings of the saved address on the contact's chains, which still hold the old name. */
export const staleCasingKeys = (before, after, address, chainIds) => {
	const keys = storedKeysOf(after, address, chainIds);
	const saved = keys.find(({ chainId, address: key }) => before[chainId]?.[key] !== after[chainId][key]);
	return saved ? keys.filter((key) => key.address !== saved.address) : [];
};
