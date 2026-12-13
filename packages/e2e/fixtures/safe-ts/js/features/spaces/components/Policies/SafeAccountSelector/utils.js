import groupBy from "../../../../../stubs/lodash.js";
import { isSafeAccountGroup } from "../../../../../@safe-global/views/features/spaces/components/Policies/SafeAccountSelector/types.js";
/** Same format as the topbar selector's row ids. */
export const buildSafeAccountId = (chainId, address) => `${chainId}:${address}`;
export const chainLabel = (option) => option.chain?.chainName ?? option.chainId;
/** Undefined while nothing has resolved: an unknown balance must read empty, not a confident `0`. */
const totalFiat = (options) => {
	const resolved = options.filter((option) => option.fiatTotal !== undefined);
	if (resolved.length === 0) return undefined;
	return String(resolved.reduce((sum, option) => sum + Number(option.fiatTotal), 0));
};
/** Undefined when the chains disagree: a header may not claim a `3/5` only some of them have. */
const sharedSetup = (options) => {
	const [first, ...rest] = options;
	const isShared = first.threshold !== undefined && first.owners !== undefined && rest.every((option) => option.threshold === first.threshold && option.owners === first.owners);
	return isShared ? {
		threshold: first.threshold,
		owners: first.owners
	} : {};
};
/**
* Groups per-chain options by address. A Safe on one chain stays a flat row — a header with a single
* child is noise. Top-level order follows first appearance; chain rows sort by chain name.
*/
export const groupSafeAccounts = (options) => {
	// Same idiom (and same insertion-order assumption) as `_getMultiChainAccounts`.
	return Object.values(groupBy(options, (option) => option.address)).map((siblings) => siblings.length === 1 ? siblings[0] : {
		address: siblings[0].address,
		name: siblings.find((option) => option.name !== undefined)?.name,
		accounts: [...siblings].sort((a, b) => chainLabel(a).localeCompare(chainLabel(b))),
		fiatTotal: totalFiat(siblings),
		...sharedSetup(siblings)
	});
};
export const flattenSafeAccounts = (entries) => entries.flatMap((entry) => isSafeAccountGroup(entry) ? entry.accounts : [entry]);
export const findSafeAccount = (entries, id) => id ? flattenSafeAccounts(entries).find((account) => account.id === id) : undefined;
