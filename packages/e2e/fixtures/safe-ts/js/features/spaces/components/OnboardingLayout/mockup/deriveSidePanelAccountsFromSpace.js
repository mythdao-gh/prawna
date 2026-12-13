import { isMultiChainSafeItem } from "../../../../../hooks/safes/isMultiChainSafeItem.js";
/**
* Dedupes by address and falls back to `nameLookup` when a safe has no name —
* the persisted Space rarely carries names, but the user's global address book does.
*/
export const deriveSidePanelAccountsFromSpace = (allSafes, nameLookup) => {
	const seen = new Set();
	const accounts = [];
	const resolveName = (address, name) => {
		if (name && name.trim()) return name;
		return nameLookup?.get(address.toLowerCase());
	};
	const pushOnce = (address, name, safeItem) => {
		const key = address.toLowerCase();
		if (seen.has(key)) return;
		seen.add(key);
		accounts.push({
			address,
			name: resolveName(address, name),
			_safeItem: safeItem
		});
	};
	for (const safe of allSafes) {
		if (isMultiChainSafeItem(safe)) {
			pushOnce(safe.address, safe.name, safe.safes[0]);
		} else {
			pushOnce(safe.address, safe.name, safe);
		}
	}
	return accounts;
};
