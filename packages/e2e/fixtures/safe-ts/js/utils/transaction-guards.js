import { DetailedExecutionInfoType, TransactionInfoType, TransferDirection, TransactionListItemType, ConflictType, TransactionTokenType } from "../@safe-global/store/gateway/types.js";
import { Operation } from "../@safe-global/store/gateway/types.js";
import { getDeployedSpendingLimitModuleAddress } from "../features/spending-limits/public/services/spendingLimitDeployments.js";
import { sameAddress } from "../@safe-global/utils/utils/addresses.js";
import { id } from "../stubs/ethers.js";
import { getSafeToL2MigrationDeployment, getMultiSendDeployments, getSignMessageLibDeployments } from "../stubs/@safe-global__safe-deployments.js";
import { isSafeMigrationCall } from "./safe-migrations.js";
import { Safe__factory, Safe_to_l2_migration__factory, Sign_message_lib__factory } from "../stubs/@safe-global__utils__types.js";
import { hasMatchingDeployment, TRUSTED_DEPLOYMENT_VERSIONS } from "../@safe-global/utils/services/contracts/deployments.js";
import { isMultiSendCalldata } from "./transaction-calldata.js";
import { decodeMultiSendData } from "../stubs/@safe-global__protocol-kit.js";
import { OperationType } from "../stubs/@safe-global__types-kit.js";
export const isTxQueued = (value) => {
	return ["AWAITING_CONFIRMATIONS", "AWAITING_EXECUTION"].includes(value);
};
export const isAwaitingExecution = (txStatus) => "AWAITING_EXECUTION" === txStatus;
const isAddressEx = (owners) => {
	return owners.every((owner) => owner.value !== undefined);
};
export const isOwner = (safeOwners = [], walletAddress) => {
	if (isAddressEx(safeOwners)) {
		return safeOwners.some((owner) => sameAddress(owner.value, walletAddress));
	}
	return safeOwners.some((owner) => sameAddress(owner.address, walletAddress));
};
/**
* The CGW `awaitingConfirmation` count is keyed off the connected wallet regardless of whether that
* wallet is an owner, so gate it on the overview's owner list: a non-owner (or watch-only) wallet
* must never be told that transactions await its signature. Returns 0 when there is no wallet, the
* wallet is not an owner, or nothing is awaiting confirmation.
*/
export const getOwnerAwaitingConfirmations = (overview, walletAddress) => {
	const awaiting = overview?.awaitingConfirmation ?? 0;
	if (awaiting <= 0) return 0;
	return isOwner(overview?.owners, walletAddress) ? awaiting : 0;
};
export const isMultisigDetailedExecutionInfo = (value) => {
	return value?.type === DetailedExecutionInfoType.MULTISIG;
};
export const isModuleDetailedExecutionInfo = (value) => {
	return value?.type === DetailedExecutionInfoType.MODULE;
};
const isMigrateToL2CallData = (value) => {
	const safeToL2MigrationDeployment = getSafeToL2MigrationDeployment();
	const safeToL2MigrationAddress = safeToL2MigrationDeployment?.defaultAddress;
	const safeToL2MigrationInterface = Safe_to_l2_migration__factory.createInterface();
	if (value.operation === OperationType.DelegateCall && sameAddress(value.to, safeToL2MigrationAddress)) {
		const migrateToL2Selector = safeToL2MigrationInterface?.getFunction("migrateToL2")?.selector;
		return migrateToL2Selector && value.data ? value.data.startsWith(migrateToL2Selector) : false;
	}
	return false;
};
export const isMigrateToL2TxData = (value, chainId) => {
	if (!value) {
		return false;
	}
	if (chainId && value?.hexData && isMultiSendCalldata(value?.hexData) && hasMatchingDeployment(getMultiSendDeployments, value.to.value, chainId, TRUSTED_DEPLOYMENT_VERSIONS)) {
		// Its a multiSend to the MultiSend contract (not CallOnly)
		const decodedMultiSend = decodeMultiSendData(value.hexData);
		const firstTx = decodedMultiSend[0];
		// We only trust the tx if the first tx is the only delegateCall
		const hasMoreDelegateCalls = decodedMultiSend.slice(1).some((value) => value.operation === OperationType.DelegateCall);
		if (!hasMoreDelegateCalls && firstTx && isMigrateToL2CallData(firstTx)) {
			return true;
		}
	}
	if (!value.hexData) {
		return false;
	}
	return isMigrateToL2CallData({
		to: value.to.value,
		data: value.hexData,
		operation: value.operation
	});
};
// TransactionInfo type guards
export const isTransferTxInfo = (value) => {
	return value.type === TransactionInfoType.TRANSFER || isSwapTransferOrderTxInfo(value);
};
/**
* A fulfillment transaction for swap, limit or twap order is always a SwapOrder
* It cannot be a TWAP order
*
* @param value
*/
export const isSwapTransferOrderTxInfo = (value) => {
	return value.type === TransactionInfoType.SWAP_TRANSFER;
};
export const isSettingsChangeTxInfo = (value) => {
	return value.type === TransactionInfoType.SETTINGS_CHANGE;
};
export const isCustomTxInfo = (value) => {
	return value.type === TransactionInfoType.CUSTOM;
};
export const isMultiSendTxInfo = (value) => {
	return value.type === TransactionInfoType.CUSTOM && value.methodName === "multiSend";
};
export const isOrderTxInfo = (value) => {
	return isSwapOrderTxInfo(value) || isTwapOrderTxInfo(value);
};
export const isMigrateToL2TxInfo = (value) => {
	const safeToL2MigrationDeployment = getSafeToL2MigrationDeployment();
	const safeToL2MigrationAddress = safeToL2MigrationDeployment?.defaultAddress;
	return isCustomTxInfo(value) && sameAddress(value.to.value, safeToL2MigrationAddress);
};
export const isSwapOrderTxInfo = (value) => {
	return value.type === TransactionInfoType.SWAP_ORDER;
};
export const isBridgeOrderTxInfo = (value) => {
	return value.type === "SwapAndBridge";
};
export const isLifiSwapTxInfo = (value) => {
	return value.type === "Swap";
};
export const isTwapOrderTxInfo = (value) => {
	return value.type === TransactionInfoType.TWAP_ORDER;
};
export const isStakingTxDepositInfo = (value) => {
	return value.type === TransactionInfoType.NATIVE_STAKING_DEPOSIT;
};
export const isStakingTxExitInfo = (value) => {
	return value.type === TransactionInfoType.NATIVE_STAKING_VALIDATORS_EXIT;
};
export const isStakingTxWithdrawInfo = (value) => {
	return value.type === TransactionInfoType.NATIVE_STAKING_WITHDRAW;
};
export const isAnyStakingTxInfo = (value) => {
	return isStakingTxDepositInfo(value) || isStakingTxExitInfo(value) || isStakingTxWithdrawInfo(value);
};
export const isCancelledSwapOrder = (value) => {
	return isSwapOrderTxInfo(value) && value.status === "cancelled";
};
export const isOpenSwapOrder = (value) => {
	return isSwapOrderTxInfo(value) && value.status === "open";
};
export const isCancellationTxInfo = (value) => {
	return isCustomTxInfo(value) && value.isCancellation;
};
export const isCreationTxInfo = (value) => {
	return value.type === TransactionInfoType.CREATION;
};
export const isOutgoingTransfer = (txInfo) => {
	return isTransferTxInfo(txInfo) && txInfo.direction.toUpperCase() === TransferDirection.OUTGOING;
};
export const isIncomingTransfer = (txInfo) => {
	return isTransferTxInfo(txInfo) && txInfo.direction.toUpperCase() === TransferDirection.INCOMING;
};
// TransactionListItem type guards
export const isLabelListItem = (value) => {
	return value.type === TransactionListItemType.LABEL;
};
export const isConflictHeaderQueuedItem = (value) => {
	return value.type === TransactionListItemType.CONFLICT_HEADER;
};
export const isDateLabel = (value) => {
	return value.type === TransactionListItemType.DATE_LABEL;
};
export const isTransactionListItem = (value) => {
	return value.type === TransactionListItemType.TRANSACTION && value.conflictType === ConflictType.NONE;
};
export const isTransactionQueuedItem = (value) => {
	return value.type === TransactionListItemType.TRANSACTION;
};
export function isRecoveryQueueItem(value) {
	const EVENT_SIGNATURE = "TransactionAdded(uint256,bytes32,address,uint256,bytes,uint8)";
	return "fragment" in value && id(EVENT_SIGNATURE) === value.fragment.topicHash;
}
// Narrows `Transaction`
// TODO: Consolidate these types with the new sdk
export const isMultisigExecutionInfo = (value) => {
	return value?.type === "MULTISIG";
};
export const isModuleExecutionInfo = (value) => value?.type === "MODULE";
export const isSignableBy = (txSummary, walletAddress) => {
	const executionInfo = isMultisigExecutionInfo(txSummary.executionInfo) ? txSummary.executionInfo : undefined;
	return !!executionInfo?.missingSigners?.some((address) => address.value === walletAddress);
};
export const isOneSignatureShort = (signatureCount, threshold) => signatureCount + 1 === threshold;
export const isConfirmableBy = (txSummary, walletAddress) => {
	if (!txSummary.executionInfo || !isMultisigExecutionInfo(txSummary.executionInfo)) {
		return false;
	}
	const { confirmationsRequired, confirmationsSubmitted } = txSummary.executionInfo;
	return confirmationsSubmitted >= confirmationsRequired || isOneSignatureShort(confirmationsSubmitted, confirmationsRequired) && isSignableBy(txSummary, walletAddress);
};
export const isExecutable = (txSummary, walletAddress, safe) => {
	if (!txSummary.executionInfo || !isMultisigExecutionInfo(txSummary.executionInfo) || safe.nonce !== txSummary.executionInfo.nonce) {
		return false;
	}
	return isConfirmableBy(txSummary, walletAddress);
};
// Spending limits
var SPENDING_LIMIT_METHODS_NAMES = /* @__PURE__ */ function(SPENDING_LIMIT_METHODS_NAMES) {
	SPENDING_LIMIT_METHODS_NAMES["ADD_DELEGATE"] = "addDelegate";
	SPENDING_LIMIT_METHODS_NAMES["SET_ALLOWANCE"] = "setAllowance";
	SPENDING_LIMIT_METHODS_NAMES["EXECUTE_ALLOWANCE_TRANSFER"] = "executeAllowanceTransfer";
	SPENDING_LIMIT_METHODS_NAMES["DELETE_ALLOWANCE"] = "deleteAllowance";
	return SPENDING_LIMIT_METHODS_NAMES;
}(SPENDING_LIMIT_METHODS_NAMES || {});
export const isSetAllowance = (method) => {
	return method === SPENDING_LIMIT_METHODS_NAMES.SET_ALLOWANCE;
};
export const isDeleteAllowance = (method) => {
	return method === SPENDING_LIMIT_METHODS_NAMES.DELETE_ALLOWANCE;
};
export const isSpendingLimitMethod = (method) => {
	return isSetAllowance(method) || isDeleteAllowance(method);
};
export const isSupportedSpendingLimitAddress = (txInfo, chainId) => {
	const toAddress = isCustomTxInfo(txInfo) ? txInfo.to.value : "";
	const spendingLimitModuleAddress = getDeployedSpendingLimitModuleAddress(chainId, [{ value: toAddress }]);
	return !!spendingLimitModuleAddress;
};
// Method parameter types
export const isArrayParameter = (parameter) => /(\[\d*?])+$/.test(parameter);
export const isAddress = (type) => type.indexOf("address") === 0;
export const isByte = (type) => type.indexOf("byte") === 0;
export const isNoneConflictType = (transaction) => {
	return transaction.type === "TRANSACTION" && transaction.conflictType === ConflictType.NONE;
};
export const isNativeTokenTransfer = (value) => {
	return value.type === TransactionTokenType.NATIVE_COIN;
};
export const isERC20Transfer = (value) => {
	return value.type === TransactionTokenType.ERC20;
};
export const isERC721Transfer = (value) => {
	return value.type === TransactionTokenType.ERC721;
};
const safeInterface = Safe__factory.createInterface();
const signMessageInterface = Sign_message_lib__factory.createInterface();
/**
* True if the tx calls `approveHash`
*/
export const isOnChainConfirmationTxData = (data) => {
	const approveHashSelector = safeInterface.getFunction("approveHash").selector;
	return Boolean(data && data.hexData?.startsWith(approveHashSelector));
};
export const isOnChainConfirmationTxInfo = (info) => {
	if (isCustomTxInfo(info)) {
		return info.methodName === "approveHash" && info.dataSize === "36";
	}
	return false;
};
export const isOnChainSignMessageTxData = (data, chainId) => {
	const signMessageSelector = signMessageInterface.getFunction("signMessage").selector;
	const toAddress = data?.to.value;
	const isDelegateCall = data?.operation === Operation.DELEGATE;
	const isSignMessageLib = toAddress !== undefined && hasMatchingDeployment(getSignMessageLibDeployments, toAddress, chainId, TRUSTED_DEPLOYMENT_VERSIONS);
	return Boolean(data && data.hexData?.startsWith(signMessageSelector) && isSignMessageLib && isDelegateCall);
};
/**
* True if the tx calls `execTransaction`
*/
export const isExecTxData = (data) => {
	const execTransactionSelector = safeInterface.getFunction("execTransaction").selector;
	return Boolean(data && data.hexData?.startsWith(execTransactionSelector));
};
export const isExecTxInfo = (info) => {
	if (isCustomTxInfo(info)) {
		return info.methodName === "execTransaction";
	}
	return false;
};
export const isNestedConfirmationTxInfo = (info) => {
	return isCustomTxInfo(info) && (isOnChainConfirmationTxInfo(info) || isExecTxInfo(info));
};
export const isSafeUpdateTxData = (data) => {
	if (!data || !data.hexData) return false;
	// Must be a trusted delegate call
	if (!(data.trustedDelegateCallTarget && data.operation === Operation.DELEGATE)) {
		return false;
	}
	// For 1.3.0+ Safes: a delegate call to any official SafeMigration deployment
	// (any version, canonical or zksync variant) calling one of its migrate methods
	if (isSafeMigrationCall(data)) {
		return true;
	}
	// For older Safes
	return isMultiSendCalldata(data.hexData) && Boolean(Array.isArray(data.dataDecoded?.parameters?.[0]?.valueDecoded) && data.dataDecoded.parameters[0].valueDecoded.some((tx) => tx.dataDecoded?.method === "changeMasterCopy"));
};
export const isSafeMigrationTxData = (data) => {
	if (!data || !data.hexData) return false;
	return isMigrateToL2CallData({
		data: data.hexData,
		to: data.to.value,
		operation: data.operation
	});
};
export const isVaultDepositTxInfo = (value) => {
	return value.type === "VaultDeposit";
};
export const isVaultRedeemTxInfo = (value) => {
	return value.type === "VaultRedeem";
};
export const isAnyEarnTxInfo = (value) => {
	return isVaultDepositTxInfo(value) || isVaultRedeemTxInfo(value);
};
