import { TransactionInfoType } from "../../../../../../@safe-global/store/gateway/types.js";
import { maybePlural } from "../../../../../../@safe-global/utils/utils/formatters.js";
import { isBridgeOrderTxInfo, isCancellationTxInfo, isCustomTxInfo, isExecTxInfo, isIncomingTransfer, isLifiSwapTxInfo, isMigrateToL2TxInfo, isMultiSendTxInfo, isNestedConfirmationTxInfo, isOrderTxInfo, isSettingsChangeTxInfo, isStakingTxExitInfo, isTransferTxInfo } from "../../../../../../utils/transaction-guards.js";
import { formatQueueAmount, getNonce, getPlainSummary, getQueueAmount, getSettingsSummary } from "../../utils.js";
const withAmount = (verb, tx, native) => {
	const amount = getQueueAmount(tx.txInfo, native);
	return amount ? `${verb} ${formatQueueAmount(amount)}` : verb;
};
/** The verbs of the types whose headline is a verb and the amount; transfers pick theirs by direction */
const AMOUNT_VERBS = {
	[TransactionInfoType.NATIVE_STAKING_DEPOSIT]: "Stake",
	[TransactionInfoType.NATIVE_STAKING_WITHDRAW]: "Claim",
	[TransactionInfoType.VAULT_DEPOSIT]: "Deposit",
	[TransactionInfoType.VAULT_REDEEM]: "Withdraw"
};
const getAmountVerb = (txInfo) => {
	if (isTransferTxInfo(txInfo)) return isIncomingTransfer(txInfo) ? "Receive" : "Send";
	return AMOUNT_VERBS[txInfo.type];
};
const getTradeHeadline = (txInfo) => {
	if (isOrderTxInfo(txInfo)) return `Swap ${txInfo.sellToken.symbol} for ${txInfo.buyToken.symbol}`;
	if (isLifiSwapTxInfo(txInfo)) return `Swap ${txInfo.fromToken.symbol} for ${txInfo.toToken.symbol}`;
	if (isBridgeOrderTxInfo(txInfo)) return `Bridge ${txInfo.fromToken.symbol}`;
	return undefined;
};
const getCustomHeadline = (tx) => {
	const { txInfo } = tx;
	if (!isCustomTxInfo(txInfo)) return undefined;
	if (isCancellationTxInfo(txInfo)) {
		const nonce = getNonce(tx);
		return nonce === undefined ? "Reject" : `Reject #${nonce}`;
	}
	if (isMultiSendTxInfo(txInfo)) return `Batch of ${getPlainSummary(txInfo)}`;
	if (isNestedConfirmationTxInfo(txInfo)) {
		return isExecTxInfo(txInfo) ? "Execute a nested Safe transaction" : "Approve a nested Safe transaction";
	}
	return getCallHeadline(txInfo);
};
const getCallHeadline = (txInfo) => {
	const summary = getPlainSummary(txInfo);
	if (isMigrateToL2TxInfo(txInfo) || !summary) return summary ?? "Contract call";
	return `Call ${summary}`;
};
/** The transaction in a few words, as text: the label of a link to it from another transaction */
export const getTxHeadline = (tx, native) => {
	const { txInfo } = tx;
	if (isSettingsChangeTxInfo(txInfo)) return getSettingsSummary(txInfo);
	if (isStakingTxExitInfo(txInfo)) {
		return `Withdraw request for ${txInfo.numValidators} validator${maybePlural(txInfo.numValidators)}`;
	}
	const verb = getAmountVerb(txInfo);
	if (verb) return withAmount(verb, tx, native);
	return getTradeHeadline(txInfo) ?? getCustomHeadline(tx) ?? "Transaction";
};
