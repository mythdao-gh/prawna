import { weakMapMemoize } from "../../../../../stubs/@reduxjs__toolkit.js";
import { isMultisigExecutionInfo, isOneSignatureShort } from "../../../../../utils/transaction-guards.js";
import { getNextNonce, getNextStatus, getNonce, getQueueStatus, getRejectedNonces, getSafeKey, getSectionRows, getSignedOtherOptions } from "../utils.js";
export const getChainKey = (safeAddress, chainId) => `${getSafeKey(safeAddress)}:${chainId}`;
export const getGroupId = (group) => group.kind === "network" ? `network-${group.chainId}` : group.kind;
const isLastSignature = (tx) => isMultisigExecutionInfo(tx.executionInfo) && isOneSignatureShort(tx.executionInfo.confirmationsSubmitted, tx.executionInfo.confirmationsRequired);
// What moves the queue forward comes first; waiting behind the next nonce sits with the blocked
const getRank = ({ status, item }, isNext) => {
	if (status === "execute") return 0;
	if (status === "sign") return isNext && isLastSignature(item.transaction) ? 1 : 2;
	return status === "waiting" && isNext ? 3 : 4;
};
const toUnits = (sections, signers) => {
	const units = [];
	for (const { safeAddress, chains } of sections) {
		for (const { chainId, items } of chains) {
			const rows = getSectionRows(items);
			const statuses = rows.map((row) => row.kind === "transaction" ? getQueueStatus(row.item.transaction, row.isNext, signers) : undefined);
			const nextNonce = getNextNonce(rows);
			const nextStatus = getNextStatus(rows, statuses);
			const rejectedNonces = getRejectedNonces(rows);
			const signedOther = getSignedOtherOptions(rows, signers);
			const scopeKey = getChainKey(safeAddress, chainId);
			const start = (key, conflict) => {
				const unit = {
					key,
					scopeKey,
					safeAddress,
					chainId,
					order: units.length,
					isNext: false,
					nextNonce,
					nextStatus,
					conflict,
					transactions: [],
					rank: 0,
					createdAt: 0
				};
				units.push(unit);
				return unit;
			};
			let conflictUnit;
			rows.forEach((row, index) => {
				if (row.kind === "conflict") {
					conflictUnit = start(`conflict-${scopeKey}-${row.nonce}-${index}`, {
						nonce: row.nonce,
						size: row.size
					});
					return;
				}
				const { transaction } = row.item;
				const unit = row.conflict && conflictUnit ? conflictUnit : start(`unit-${transaction.id}`);
				unit.isNext = row.isNext;
				unit.transactions.push({
					item: row.item,
					status: statuses[index] ?? "waiting",
					conflict: row.conflict,
					canReject: !rejectedNonces.has(getNonce(transaction) ?? -1),
					signedOther: signedOther.has(transaction.id)
				});
			});
		}
	}
	for (const unit of units) {
		unit.rank = Math.min(...unit.transactions.map((transaction) => getRank(transaction, unit.isNext)));
		unit.createdAt = Math.min(...unit.transactions.map(({ item }) => item.transaction.timestamp));
	}
	return units;
};
const byNetwork = (units) => {
	const groups = new Map();
	for (const unit of units) {
		const group = groups.get(unit.chainId) ?? {
			kind: "network",
			chainId: unit.chainId,
			units: []
		};
		group.units.push(unit);
		groups.set(unit.chainId, group);
	}
	return [...groups.values()];
};
const byUrgency = (a, b) => a.rank - b.rank || a.createdAt - b.createdAt || a.order - b.order;
const GROUPINGS = {
	status: (units) => [{
		kind: "all",
		units: [...units].sort(byUrgency)
	}],
	network: byNetwork,
	next: (units) => [{
		kind: "next",
		units: units.filter((unit) => unit.isNext)
	}, {
		kind: "behind",
		units: byNetwork(units.filter((unit) => !unit.isNext)).flatMap((group) => group.units)
	}].filter((group) => group.units.length > 0)
};
/** The queue as units, worked out once per response and signer set, whichever grouping shows it. */
export const getQueueUnits = weakMapMemoize(toUnits);
/** The units arranged for a grouping, kept for each grouping of the same units so switching back is a lookup. */
export const getQueueGroups = weakMapMemoize((units, groupBy) => GROUPINGS[groupBy](units));
