import { sameAddress } from "../../../../../../@safe-global/utils/utils/addresses.js";
import { formatDateTime } from "../../../../../../@safe-global/utils/utils/date.js";
import { shortenAddress } from "../../../../../../@safe-global/utils/utils/formatters.js";
import { isMultisigDetailedExecutionInfo, isMultisigExecutionInfo } from "../../../../../../utils/transaction-guards.js";
import { getGaugeTone, getMissingSummary } from "../../SignersTooltip/utils.js";
/**
* Whether the user signs through a nested Safe, as far as it is known for all their signer wallets. The check only sees
* the connected wallet, so with other linked wallets a "no" isn't known: undefined, and no note.
*/
export const getKnownNestedOwner = (isNestedOwner, wallets, connected) => {
	if (isNestedOwner === true) return true;
	if (isNestedOwner === false && [...wallets].every((wallet) => wallet === connected?.toLowerCase())) return false;
	return undefined;
};
const getCreator = (execution, resolveName) => {
	const proposer = execution.proposedByDelegate ?? execution.proposer;
	return proposer ? resolveName(proposer.value) || proposer.name || shortenAddress(proposer.value) : "Unknown";
};
const getRows = (args) => {
	const { execution, isYou, resolveName } = args;
	const party = (address, name) => ({
		address,
		name: resolveName(address) || name || undefined
	});
	const confirmations = [...execution.confirmations].sort((a, b) => a.submittedAt - b.submittedAt);
	return [
		{
			id: "created",
			status: "created",
			name: getCreator(execution, resolveName)
		},
		...confirmations.map(({ signer, submittedAt }) => ({
			id: signer.value,
			status: "signed",
			signer: party(signer.value, signer.name),
			time: formatDateTime(submittedAt),
			you: isYou(signer.value)
		})),
		...args.unsigned.map((signer) => ({
			id: signer.value,
			status: args.missing > 0 ? "needed" : "not-needed",
			signer: party(signer.value, signer.name),
			you: isYou(signer.value)
		}))
	];
};
const getProgress = (tx, execution) => {
	if (execution) return {
		count: execution.confirmations.length,
		threshold: execution.confirmationsRequired
	};
	const summary = isMultisigExecutionInfo(tx.executionInfo) ? tx.executionInfo : undefined;
	return {
		count: summary?.confirmationsSubmitted ?? 0,
		threshold: summary?.confirmationsRequired ?? 0
	};
};
// Only said once the user's wallets and nested Safes are known: without one, they may simply not have connected it
const getNotSignerNote = (args) => {
	const isSigner = args.execution.signers.some(({ value }) => args.isYou(value)) || args.isNestedOwner !== false;
	return args.wallets.size > 0 && !isSigner ? `You aren't a signer of ${args.safeName}.` : undefined;
};
/** Who created and signed the transaction, in order, then who hasn't: needed until the threshold is met */
export const getSignatures = (args) => {
	const { details, wallets } = args;
	const execution = isMultisigDetailedExecutionInfo(details?.detailedExecutionInfo) ? details.detailedExecutionInfo : undefined;
	const { count, threshold } = getProgress(args.tx, execution);
	const missing = Math.max(0, threshold - count);
	const tone = getGaugeTone(args.status);
	if (!execution) {
		return {
			count,
			threshold,
			tone,
			rows: [],
			loading: args.detailsLoading,
			meta: missing > 0 ? getMissingSummary(missing) : undefined
		};
	}
	const isYou = (address) => wallets.has(address.toLowerCase());
	const unsigned = execution.signers.filter((signer) => !execution.confirmations.some((confirmation) => sameAddress(confirmation.signer.value, signer.value)));
	return {
		count,
		threshold,
		tone,
		rows: getRows({
			execution,
			unsigned,
			missing,
			isYou,
			resolveName: args.resolveName
		}),
		loading: false,
		meta: missing > 0 ? getMissingSummary(missing, unsigned.length) : undefined,
		note: getNotSignerNote({
			...args,
			execution,
			isYou
		})
	};
};
/** The names of the owners other than the user who haven't signed yet, for the status hint */
export const getWaitingOn = (signatures) => signatures.rows.length === 0 ? undefined : signatures.rows.flatMap((row) => row.status === "needed" && !row.you ? [row.signer.name ?? shortenAddress(row.signer.address)] : []);
