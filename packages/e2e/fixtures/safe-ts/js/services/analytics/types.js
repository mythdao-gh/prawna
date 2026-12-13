/**
* These event names are passed straight to GTM
*/
export let EventType = /* @__PURE__ */ function(EventType) {
	EventType["PAGEVIEW"] = "pageview";
	EventType["CLICK"] = "customClick";
	EventType["META"] = "metadata";
	EventType["SAFE_APP"] = "safeApp";
	EventType["SAFE_CREATED"] = "safe_created";
	EventType["SAFE_ACTIVATED"] = "safe_activated";
	EventType["SAFE_OPENED"] = "safe_opened";
	EventType["WALLET_CONNECTED"] = "wallet_connected";
	EventType["TX_CREATED"] = "tx_created";
	EventType["TX_CONFIRMED"] = "tx_confirmed";
	EventType["TX_EXECUTED"] = "tx_executed";
	return EventType;
}({});
export let DeviceType = /* @__PURE__ */ function(DeviceType) {
	DeviceType["DESKTOP"] = "desktop";
	DeviceType["MOBILE"] = "mobile";
	DeviceType["TABLET"] = "tablet";
	return DeviceType;
}({});
export let AnalyticsUserProperties = /* @__PURE__ */ function(AnalyticsUserProperties) {
	AnalyticsUserProperties["WALLET_LABEL"] = "walletLabel";
	AnalyticsUserProperties["WALLET_ADDRESS"] = "walletAddress";
	return AnalyticsUserProperties;
}({});
// These are used for the generic stepper flow events (Next, Back)
export let TxFlowType = /* @__PURE__ */ function(TxFlowType) {
	TxFlowType["ADD_OWNER"] = "add-owner";
	TxFlowType["CANCEL_RECOVERY"] = "cancel-recovery";
	TxFlowType["CHANGE_THRESHOLD"] = "change-threshold";
	TxFlowType["CONFIRM_BATCH"] = "confirm-batch";
	TxFlowType["CONFIRM_TX"] = "confirm-tx";
	TxFlowType["NFT_TRANSFER"] = "nft-transfer";
	TxFlowType["REJECT_TX"] = "reject-tx";
	TxFlowType["REMOVE_GUARD"] = "remove-guard";
	TxFlowType["REMOVE_MODULE"] = "remove-module";
	TxFlowType["REMOVE_OWNER"] = "remove-owner";
	TxFlowType["REMOVE_RECOVERY"] = "remove-recovery";
	TxFlowType["REMOVE_SPENDING_LIMIT"] = "remove-spending-limit";
	TxFlowType["REPLACE_OWNER"] = "replace-owner";
	TxFlowType["SETUP_RECOVERY"] = "setup-recovery";
	TxFlowType["SETUP_SPENDING_LIMIT"] = "setup-spending-limit";
	TxFlowType["SETUP_SPACE_SPENDING_LIMIT"] = "setup-space-spending-limit";
	TxFlowType["SETUP_SPACE_RECIPIENT_ALLOWLIST"] = "setup-space-recipient-allowlist";
	TxFlowType["APPLY_SPACE_RECIPIENT_ALLOWLIST"] = "apply-space-recipient-allowlist";
	TxFlowType["REMOVE_SPACE_RECIPIENT_ALLOWLIST"] = "remove-space-recipient-allowlist";
	TxFlowType["REMOVE_SPACE_POLICY_GUARD"] = "remove-space-policy-guard";
	TxFlowType["EDIT_SPACE_SPENDING_LIMIT"] = "edit-space-spending-limit";
	TxFlowType["EDIT_SPACE_RECIPIENT_ALLOWLIST"] = "edit-space-recipient-allowlist";
	TxFlowType["ENABLE_SPACE_SPENDING_LIMIT_MODULE"] = "enable-space-spending-limit-module";
	TxFlowType["SIGN_MESSAGE_ON_CHAIN"] = "sign-message-on-chain";
	TxFlowType["SIGNERS_STRUCTURE"] = "signers-structure";
	TxFlowType["START_RECOVERY"] = "propose-recovery";
	TxFlowType["TOKEN_TRANSFER"] = "token-transfer";
	TxFlowType["UPDATE_SAFE"] = "update-safe";
	return TxFlowType;
}({});
