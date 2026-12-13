import { FEATURES, hasFeature } from "../../../../../../@safe-global/utils/utils/chains.js";
import { formatDateTime } from "../../../../../../@safe-global/utils/utils/date.js";
import { shortenAddress } from "../../../../../../@safe-global/utils/utils/formatters.js";
import { isBridgeOrderTxInfo, isMultisigDetailedExecutionInfo, isMultisigExecutionInfo } from "../../../../../../utils/transaction-guards.js";
import { getQueueWarnings } from "../../utils.js";
import { getTxHeadline } from "./headline.js";
/** Changes when the row's summary moves: someone signed or the status changed */
export const getSummaryKey = (tx) => {
	const executionInfo = isMultisigExecutionInfo(tx.executionInfo) ? tx.executionInfo : undefined;
	return `${tx.txStatus}:${executionInfo?.confirmationsSubmitted ?? ""}`;
};
export const getDrawerWarnings = (args) => {
	const { tx, safeAddress, chain, chains, expired } = args;
	const bridgeTo = isBridgeOrderTxInfo(tx.txInfo) ? tx.txInfo.toChain : undefined;
	return getQueueWarnings({
		tx,
		safeAddress,
		checksTokens: !!chain && hasFeature(chain, FEATURES.DEFAULT_TOKENLIST),
		expired,
		unknownNetwork: !!bridgeTo && chains.length > 0 && !chains.some((known) => known.chainId === bridgeTo)
	});
};
export const getMultisigExecution = (details) => isMultisigDetailedExecutionInfo(details?.detailedExecutionInfo) ? details.detailedExecutionInfo : undefined;
export const getHeader = (args) => ({
	title: getTxHeadline(args.tx, args.native),
	safeAddress: args.safeAddress,
	subtitle: [args.safeName, args.chain?.chainName].filter(Boolean).join(" · ")
});
export const getSafeApp = (tx) => tx.safeAppInfo ? {
	name: tx.safeAppInfo.name,
	logoUri: tx.safeAppInfo.logoUri ?? undefined
} : undefined;
const getNoteAuthor = (execution, resolveName) => {
	const author = execution?.proposedByDelegate ?? execution?.proposer;
	return author ? resolveName(author.value) || author.name || shortenAddress(author.value) : undefined;
};
export const getNote = (args) => {
	const { tx, chain, execution, resolveName } = args;
	if (!chain || !hasFeature(chain, FEATURES.TX_NOTES) || !tx.note) return undefined;
	return {
		text: tx.note,
		author: getNoteAuthor(execution, resolveName),
		date: execution ? formatDateTime(execution.submittedAt) : undefined
	};
};
/** The Safe version is only known when the open Safe is the transaction's */
export const getScopeSafeVersion = (safe, chainId) => safe.chainId === chainId && !!safe.address.value ? safe.version : undefined;
