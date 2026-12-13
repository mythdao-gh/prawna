import { useMemo } from "../../../../stubs/react.js";
import { useRouter } from "../../../../stubs/next.js";
import { shortenAddress } from "../../../../@safe-global/utils/utils/formatters.js";
import { isMultiChainSafeItem } from "../../../../hooks/safes/isMultiChainSafeItem.js";
import { useGetHref } from "../../../../hooks/safes/useGetHref.js";
import { selectUndeployedSafes } from "../../../counterfactual/public/store/undeployedSafesSlice.js";
import { isPredictedSafeProps } from "../../../counterfactual/public/utils/typeGuards.js";
import { getSafeSetups, getSharedSetup, hasMultiChainAddNetworkFeature } from "../../../multichain/public/utils/utils.js";
import { useSafeSpaces } from "../../../../hooks/useSafeSpaces.js";
import { useAppSelector } from "../../../../store/index.js";
import useChains from "../../../../hooks/useChains.js";
import useWallet from "../../../../hooks/wallets/useWallet.js";
import { getOwnerAwaitingConfirmations } from "../../../../utils/transaction-guards.js";
/** Every chain a rename from this row would target — one for a single Safe, all of them for a group. */
export const getContextMenuChainIds = (contextMenu) => contextMenu.type === "multi" ? contextMenu.chainIds : [contextMenu.chainId];
export const overviewKey = (chainId, address) => `${chainId}:${address.toLowerCase()}`;
/**
* Network sort key: the chain identity to order the Networks column by (e.g. Ethereum before
* Polygon), not the number of chains. A multi-chain account is represented by its alphabetically
* first chain name; chains with no config fall back to their id so they still sort deterministically.
*/
const networkSortKey = (safes, chainMap) => {
	const names = safes.map((s) => (chainMap[s.chainId]?.chainName ?? s.chainId).toLowerCase());
	return names.sort()[0] ?? "";
};
/** Unions workspace memberships across a multi-chain safe's per-chain keys, deduped by space uuid. */
const unionWorkspaces = (safes, safeSpaces) => {
	const byUuid = new Map();
	for (const safe of safes) {
		for (const space of safeSpaces[overviewKey(safe.chainId, safe.address)] ?? []) {
			byUuid.set(space.uuid, space);
		}
	}
	return Array.from(byUuid.values());
};
const buildSafeLine = (safe, deps, variant) => {
	const { chainId, address, isReadOnly, name } = safe;
	const chain = deps.chainMap[chainId];
	const overview = deps.overviewByKey.get(overviewKey(chainId, address));
	const undeployed = deps.undeployedSafes[chainId]?.[address];
	const isActivating = undeployed ? undeployed.status.status !== "AWAITING_EXECUTION" : false;
	const setup = getSharedSetup(getSafeSetups([safe], deps.overviews, deps.undeployedSafes));
	const isReplayable = hasMultiChainAddNetworkFeature(chain) && !isReadOnly && (!undeployed || !isPredictedSafeProps(undeployed.props));
	return {
		key: `${chainId}:${address}`,
		variant,
		source: safe,
		address,
		chainId,
		displayName: variant === "child" ? chain?.chainName ?? shortenAddress(address) : name || shortenAddress(address),
		showAddress: variant === "single",
		expandable: false,
		threshold: setup?.threshold,
		owners: setup?.owners.length,
		thresholdMixed: false,
		workspaces: variant === "child" ? [] : deps.safeSpaces[overviewKey(chainId, address)] ?? [],
		pending: overview?.queued ?? 0,
		awaitingConfirmation: getOwnerAwaitingConfirmations(overview, deps.walletAddress),
		balance: overview?.fiatTotal,
		href: chain ? deps.getHref(chain, address) : undefined,
		contextMenu: {
			type: "single",
			name: name ?? "",
			address,
			chainId,
			addNetwork: isReplayable,
			undeployedSafe: Boolean(undeployed)
		},
		dataLoaded: Boolean(overview || undeployed),
		undeployed: Boolean(undeployed),
		isActivating
	};
};
const buildSingleGroup = (item, deps) => {
	const parent = buildSafeLine(item, deps, "single");
	return {
		parent,
		children: [],
		sort: {
			name: (item.name ?? "").toLowerCase(),
			threshold: parent.threshold ?? null,
			owners: parent.owners ?? null,
			networks: networkSortKey([item], deps.chainMap),
			workspaces: parent.workspaces.length
		}
	};
};
const buildMultiGroup = (item, deps) => {
	const { address, safes, name } = item;
	const shared = getSharedSetup(getSafeSetups(safes, deps.overviews, deps.undeployedSafes));
	const overviewsForItem = safes.map((s) => deps.overviewByKey.get(overviewKey(s.chainId, s.address)));
	const workspaces = unionWorkspaces(safes, deps.safeSpaces);
	const children = safes.map((s) => buildSafeLine(s, deps, "child"));
	const pending = overviewsForItem.reduce((sum, o) => sum + (o?.queued ?? 0), 0);
	const awaitingConfirmation = overviewsForItem.reduce((sum, o) => sum + getOwnerAwaitingConfirmations(o, deps.walletAddress), 0);
	const fiatValues = overviewsForItem.filter((o) => Boolean(o)).map((o) => Number(o.fiatTotal));
	const hasReplayableSafe = safes.some((s) => {
		const undeployed = deps.undeployedSafes[s.chainId]?.[s.address];
		return (!undeployed || !isPredictedSafeProps(undeployed.props)) && hasMultiChainAddNetworkFeature(deps.chainMap[s.chainId]);
	});
	const dataLoaded = safes.some((s) => Boolean(deps.overviewByKey.get(overviewKey(s.chainId, s.address)) || deps.undeployedSafes[s.chainId]?.[s.address]));
	// The aggregate shows a balance whenever any chain is deployed; the "Not activated" badge only stands in
	// for the balance when every chain is still counterfactual.
	const isFullyUndeployed = safes.length > 0 && safes.every((s) => deps.undeployedSafes[s.chainId]?.[s.address]);
	const isActivating = isFullyUndeployed && safes.some((s) => deps.undeployedSafes[s.chainId]?.[s.address]?.status.status !== "AWAITING_EXECUTION");
	const childThresholds = children.map((c) => c.threshold).filter((t) => t != null);
	const parent = {
		key: address,
		variant: "group",
		source: item,
		address,
		chainId: safes[0]?.chainId ?? "",
		displayName: name || shortenAddress(address),
		showAddress: true,
		expandable: true,
		networks: safes,
		threshold: shared?.threshold,
		owners: shared?.owners.length,
		thresholdMixed: !shared,
		workspaces,
		pending,
		awaitingConfirmation,
		balance: fiatValues.length ? String(fiatValues.reduce((a, b) => a + b, 0)) : undefined,
		contextMenu: {
			type: "multi",
			name: name ?? "",
			address,
			chainIds: safes.map((s) => s.chainId),
			addNetwork: hasReplayableSafe
		},
		dataLoaded,
		undeployed: isFullyUndeployed,
		isActivating
	};
	return {
		parent,
		children,
		sort: {
			name: (name ?? "").toLowerCase(),
			threshold: shared?.threshold ?? (childThresholds.length ? Math.max(...childThresholds) : null),
			owners: parent.owners ?? null,
			networks: networkSortKey(safes, deps.chainMap),
			workspaces: workspaces.length
		}
	};
};
/**
* Enriches grouped Safe items with the data the accounts table sorts and renders by: resolves
* workspace membership and derives per-account threshold, networks, workspaces, pending and balance
* from the `overviewsByKey` map (populated lazily per row by `useRowOverviews`). Sort keys are
* computed at the group level so multi-chain children never detach from their parent when the table
* re-sorts.
*
* Resolved only when `withWorkspaces` is true to avoid one `/spaces/{id}/safes` request per workspace.
*/
export function useSafeAccountRows(items, overviewsByKey, withWorkspaces = true) {
	const router = useRouter();
	const getHref = useGetHref(router);
	const undeployedSafes = useAppSelector(selectUndeployedSafes);
	const { configs } = useChains();
	const { safeSpaces } = useSafeSpaces(!withWorkspaces);
	const { address: walletAddress } = useWallet() ?? {};
	const chainMap = useMemo(() => Object.fromEntries(configs.map((c) => [c.chainId, c])), [configs]);
	const groups = useMemo(() => {
		const overviewList = Array.from(overviewsByKey.values());
		const deps = {
			overviews: overviewList,
			overviewByKey: overviewsByKey,
			safeSpaces,
			undeployedSafes,
			chainMap,
			getHref,
			walletAddress
		};
		return items.map((item) => isMultiChainSafeItem(item) ? buildMultiGroup(item, deps) : buildSingleGroup(item, deps));
	}, [
		items,
		overviewsByKey,
		safeSpaces,
		undeployedSafes,
		chainMap,
		getHref,
		walletAddress
	]);
	return { groups };
}
const compareAddresses = (a, b) => a.parent.address.toLowerCase().localeCompare(b.parent.address.toLowerCase());
/**
* Name column: named accounts sort before unnamed ones (in both directions); unnamed accounts fall
* back to their address. Within each bucket the order flips with the sort direction, so toggling
* asc/desc actually reverses an all-unnamed list. Address also breaks ties between equal names.
*/
const compareByName = (a, b, order) => {
	const an = a.sort.name;
	const bn = b.sort.name;
	if (an && !bn) return -1;
	if (!an && bn) return 1;
	const cmp = an && bn ? an.localeCompare(bn) || compareAddresses(a, b) : compareAddresses(a, b);
	return order === "asc" ? cmp : -cmp;
};
/**
* Threshold column: sorts by required signatures (M), then by owner count (N) so e.g. 2/3 orders
* before 2/15. Accounts with no known threshold sink to the bottom in both directions.
*/
const compareByThreshold = (a, b, order) => {
	const at = a.sort.threshold;
	const bt = b.sort.threshold;
	if (at === null && bt === null) return 0;
	if (at === null) return 1;
	if (bt === null) return -1;
	const cmp = at - bt || (a.sort.owners ?? 0) - (b.sort.owners ?? 0);
	return order === "asc" ? cmp : -cmp;
};
/** Orders groups by a sortable column; empty/unknown values always sink to the bottom. */
export const compareGroups = (a, b, orderBy, order) => {
	if (orderBy === "name") return compareByName(a, b, order);
	if (orderBy === "threshold") return compareByThreshold(a, b, order);
	const av = a.sort[orderBy];
	const bv = b.sort[orderBy];
	const aEmpty = av === null || av === "";
	const bEmpty = bv === null || bv === "";
	if (aEmpty && bEmpty) return 0;
	if (aEmpty) return 1;
	if (bEmpty) return -1;
	const cmp = typeof av === "string" && typeof bv === "string" ? av.localeCompare(bv) : av < bv ? -1 : av > bv ? 1 : 0;
	return order === "asc" ? cmp : -cmp;
};
