import { SettingsInfoType, TransactionInfoType } from "../../../@safe-global/store/gateway/types.js";
import { ConfirmBatchFlow } from "../../tx-flow/flows/ConfirmBatchFlow.js";
import { isMultiSendTxInfo } from "../../../utils/transaction-guards.js";
import { isAddOwnerWithThresholdCalldata, isChangeThresholdCalldata, isRemoveOwnerCalldata, isSwapOwnerCalldata } from "../../../utils/transaction-calldata.js";
const MANAGE_SIGNERS_SETTING_INFO_TYPES = [
	"ADD_OWNER",
	"REMOVE_OWNER",
	"SWAP_OWNER",
	"CHANGE_THRESHOLD"
];
const MANAGE_SIGNERS_CALLDATA_GUARDS = [
	isAddOwnerWithThresholdCalldata,
	isRemoveOwnerCalldata,
	isSwapOwnerCalldata,
	isChangeThresholdCalldata
];
export function isManageSignersView(txInfo, txData) {
	if (txInfo.type === TransactionInfoType.SETTINGS_CHANGE) {
		return !!txInfo.settingsInfo && MANAGE_SIGNERS_SETTING_INFO_TYPES.includes(txInfo.settingsInfo.type);
	}
	if (isMultiSendTxInfo(txInfo) && Array.isArray(txData?.dataDecoded?.parameters?.[0]?.valueDecoded)) {
		return txData.dataDecoded.parameters[0].valueDecoded.every(({ data }) => {
			return data && MANAGE_SIGNERS_CALLDATA_GUARDS.some((guard) => guard(data));
		});
	}
	return false;
}
export const isSettingsChangeView = (txInfo) => txInfo.type === TransactionInfoType.SETTINGS_CHANGE && txInfo.settingsInfo?.type !== SettingsInfoType.SET_FALLBACK_HANDLER;
export const isConfirmBatchView = (txFlow) => txFlow?.type === ConfirmBatchFlow;
export const isChangeThresholdView = (txInfo) => txInfo.type === TransactionInfoType.SETTINGS_CHANGE && txInfo.settingsInfo?.type === SettingsInfoType.CHANGE_THRESHOLD;
