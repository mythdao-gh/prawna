import { getNextNonce, getNextStatus, getNonce, getQueueStatus, getRejectedNonces, getSafeKey, getSectionRows, getSignedOtherOptions } from "../utils.js";
import { getChainKey, getGroupId } from "./queueGroups.js";
const SUMMARY_LABELS = {
	execute: "to execute",
	sign: "to sign",
	waiting: "waiting on others",
	blocked: "blocked"
};
const SUMMARY_ORDER = [
	"execute",
	"sign",
	"waiting",
	"blocked"
];
const getSummary = (statuses) => SUMMARY_ORDER.flatMap((status) => {
	const count = statuses.filter((other) => other === status).length;
	return count ? [`${count} ${SUMMARY_LABELS[status]}`] : [];
}).join(" · ");
/** The queue as the virtualized table's rows, in order; collapsed Safes and chains leave their rows out. */
export const buildQueueList = (args) => args.sections.flatMap((section) => {
	const safeKey = getSafeKey(section.safeAddress);
	const safeCollapsed = args.collapsedSafes.has(safeKey);
	const chains = section.chains.map(({ chainId, items }) => {
		const rows = getSectionRows(items);
		const statuses = rows.map((row) => row.kind === "transaction" ? getQueueStatus(row.item.transaction, row.isNext, args.signers) : undefined);
		return {
			chainId,
			rows,
			signedOther: getSignedOtherOptions(rows, args.signers),
			nextNonce: getNextNonce(rows),
			nextStatus: getNextStatus(rows, statuses),
			rejectedNonces: getRejectedNonces(rows),
			statuses
		};
	});
	const band = {
		kind: "safe",
		key: `safe-${safeKey}`,
		section,
		collapsed: safeCollapsed,
		collapsedChainIds: section.chains.map(({ chainId }) => chainId).filter((chainId) => args.collapsedChains.has(getChainKey(section.safeAddress, chainId))),
		summary: getSummary(chains.flatMap((chain) => chain.statuses.filter((status) => status !== undefined)))
	};
	if (safeCollapsed) return [band];
	return [band, ...chains.flatMap(({ chainId, rows, nextNonce, nextStatus, rejectedNonces, statuses, signedOther }) => {
		const scopeKey = getChainKey(section.safeAddress, chainId);
		const chainCollapsed = args.collapsedChains.has(scopeKey);
		const header = {
			kind: "chain",
			key: `chain-${scopeKey}`,
			scopeKey,
			safeAddress: section.safeAddress,
			chainId,
			nextNonce,
			collapsed: chainCollapsed
		};
		if (chainCollapsed) return [header];
		return [header, ...rows.map((row, index) => row.kind === "conflict" ? {
			kind: "conflict",
			key: `conflict-${scopeKey}-${row.nonce}-${index}`,
			scopeKey,
			safeAddress: section.safeAddress,
			chainId,
			nonce: row.nonce,
			size: row.size,
			status: statuses[index + 1],
			nextNonce
		} : {
			kind: "transaction",
			key: `tx-${row.item.transaction.id}`,
			scopeKey,
			safeAddress: section.safeAddress,
			chainId,
			item: row.item,
			status: statuses[index] ?? "waiting",
			nextNonce,
			nextStatus,
			conflict: row.conflict,
			canReject: !rejectedNonces.has(getNonce(row.item.transaction) ?? -1),
			signedOther: signedOther.has(row.item.transaction.id)
		})];
	})];
});
const toUnitRows = (unit) => {
	const { scopeKey, safeAddress, chainId, nextNonce, nextStatus, conflict } = unit;
	const header = conflict ? [{
		kind: "conflict",
		key: unit.key,
		scopeKey,
		safeAddress,
		chainId,
		nonce: conflict.nonce,
		size: conflict.size,
		status: unit.transactions[0]?.status,
		nextNonce
	}] : [];
	return [...header, ...unit.transactions.map(({ item, status, conflict: option, canReject, signedOther }) => ({
		kind: "transaction",
		key: `tx-${item.transaction.id}`,
		scopeKey,
		safeAddress,
		chainId,
		item,
		status,
		nextNonce,
		nextStatus,
		conflict: option,
		canReject,
		signedOther
	}))];
};
/** A grouping flattened into the rows the table renders: a band per group, then its rows. The Status list has no band. */
export const buildGroupedQueueList = (args) => args.groups.flatMap((group) => {
	const rows = group.units.flatMap(toUnitRows);
	if (group.kind === "all") return rows;
	const id = getGroupId(group);
	const collapsed = args.collapsedGroups.has(id);
	const band = {
		kind: "group",
		key: `group-${id}`,
		id,
		group: group.kind,
		chainId: group.chainId,
		count: group.units.reduce((count, unit) => count + unit.transactions.length, 0),
		collapsed
	};
	return collapsed ? [band] : [band, ...rows];
});
