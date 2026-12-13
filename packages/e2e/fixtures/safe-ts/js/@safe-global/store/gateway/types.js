export let Operation = /* @__PURE__ */ function(Operation) {
	Operation[Operation["CALL"] = 0] = "CALL";
	Operation[Operation["DELEGATE"] = 1] = "DELEGATE";
	return Operation;
}({});
export let RPC_AUTHENTICATION = /* @__PURE__ */ function(RPC_AUTHENTICATION) {
	RPC_AUTHENTICATION["API_KEY_PATH"] = "API_KEY_PATH";
	RPC_AUTHENTICATION["NO_AUTHENTICATION"] = "NO_AUTHENTICATION";
	RPC_AUTHENTICATION["UNKNOWN"] = "UNKNOWN";
	return RPC_AUTHENTICATION;
}({});
export let TransactionStatus = /* @__PURE__ */ function(TransactionStatus) {
	TransactionStatus["AWAITING_CONFIRMATIONS"] = "AWAITING_CONFIRMATIONS";
	TransactionStatus["AWAITING_EXECUTION"] = "AWAITING_EXECUTION";
	TransactionStatus["CANCELLED"] = "CANCELLED";
	TransactionStatus["FAILED"] = "FAILED";
	TransactionStatus["SUCCESS"] = "SUCCESS";
	return TransactionStatus;
}({});
export let TransferDirection = /* @__PURE__ */ function(TransferDirection) {
	TransferDirection["INCOMING"] = "INCOMING";
	TransferDirection["OUTGOING"] = "OUTGOING";
	TransferDirection["UNKNOWN"] = "UNKNOWN";
	return TransferDirection;
}({});
export let TokenType = /* @__PURE__ */ function(TokenType) {
	TokenType["ERC20"] = "ERC20";
	TokenType["ERC721"] = "ERC721";
	TokenType["NATIVE_TOKEN"] = "NATIVE_TOKEN";
	return TokenType;
}({});
export let TransactionTokenType = /* @__PURE__ */ function(TransactionTokenType) {
	TransactionTokenType["ERC20"] = "ERC20";
	TransactionTokenType["ERC721"] = "ERC721";
	TransactionTokenType["NATIVE_COIN"] = "NATIVE_COIN";
	return TransactionTokenType;
}({});
export let SettingsInfoType = /* @__PURE__ */ function(SettingsInfoType) {
	SettingsInfoType["SET_FALLBACK_HANDLER"] = "SET_FALLBACK_HANDLER";
	SettingsInfoType["ADD_OWNER"] = "ADD_OWNER";
	SettingsInfoType["REMOVE_OWNER"] = "REMOVE_OWNER";
	SettingsInfoType["SWAP_OWNER"] = "SWAP_OWNER";
	SettingsInfoType["CHANGE_THRESHOLD"] = "CHANGE_THRESHOLD";
	SettingsInfoType["CHANGE_IMPLEMENTATION"] = "CHANGE_MASTER_COPY";
	SettingsInfoType["ENABLE_MODULE"] = "ENABLE_MODULE";
	SettingsInfoType["DISABLE_MODULE"] = "DISABLE_MODULE";
	SettingsInfoType["SET_GUARD"] = "SET_GUARD";
	SettingsInfoType["DELETE_GUARD"] = "DELETE_GUARD";
	return SettingsInfoType;
}({});
export let TransactionInfoType = /* @__PURE__ */ function(TransactionInfoType) {
	TransactionInfoType["TRANSFER"] = "Transfer";
	TransactionInfoType["SETTINGS_CHANGE"] = "SettingsChange";
	TransactionInfoType["CUSTOM"] = "Custom";
	TransactionInfoType["CREATION"] = "Creation";
	TransactionInfoType["SWAP_ORDER"] = "SwapOrder";
	TransactionInfoType["TWAP_ORDER"] = "TwapOrder";
	TransactionInfoType["SWAP_TRANSFER"] = "SwapTransfer";
	TransactionInfoType["NATIVE_STAKING_DEPOSIT"] = "NativeStakingDeposit";
	TransactionInfoType["NATIVE_STAKING_VALIDATORS_EXIT"] = "NativeStakingValidatorsExit";
	TransactionInfoType["NATIVE_STAKING_WITHDRAW"] = "NativeStakingWithdraw";
	TransactionInfoType["SWAP"] = "Swap";
	TransactionInfoType["SWAP_AND_BRIDGE"] = "SwapAndBridge";
	TransactionInfoType["VAULT_DEPOSIT"] = "VaultDeposit";
	TransactionInfoType["VAULT_REDEEM"] = "VaultRedeem";
	return TransactionInfoType;
}({});
export let ConflictType = /* @__PURE__ */ function(ConflictType) {
	ConflictType["NONE"] = "None";
	ConflictType["HAS_NEXT"] = "HasNext";
	ConflictType["END"] = "End";
	return ConflictType;
}({});
export let TransactionListItemType = /* @__PURE__ */ function(TransactionListItemType) {
	TransactionListItemType["TRANSACTION"] = "TRANSACTION";
	TransactionListItemType["LABEL"] = "LABEL";
	TransactionListItemType["CONFLICT_HEADER"] = "CONFLICT_HEADER";
	TransactionListItemType["DATE_LABEL"] = "DATE_LABEL";
	return TransactionListItemType;
}({});
export let LabelValue = /* @__PURE__ */ function(LabelValue) {
	LabelValue["Queued"] = "Queued";
	LabelValue["Next"] = "Next";
	return LabelValue;
}({});
export let DetailedExecutionInfoType = /* @__PURE__ */ function(DetailedExecutionInfoType) {
	DetailedExecutionInfoType["MULTISIG"] = "MULTISIG";
	DetailedExecutionInfoType["MODULE"] = "MODULE";
	return DetailedExecutionInfoType;
}({});
export let StartTimeValue = /* @__PURE__ */ function(StartTimeValue) {
	StartTimeValue["AT_MINING_TIME"] = "AT_MINING_TIME";
	StartTimeValue["AT_EPOCH"] = "AT_EPOCH";
	return StartTimeValue;
}({});
export let SafeAppAccessPolicyTypes = /* @__PURE__ */ function(SafeAppAccessPolicyTypes) {
	SafeAppAccessPolicyTypes["NoRestrictions"] = "NO_RESTRICTIONS";
	SafeAppAccessPolicyTypes["DomainAllowlist"] = "DOMAIN_ALLOWLIST";
	return SafeAppAccessPolicyTypes;
}({});
export let SafeAppSocialPlatforms = /* @__PURE__ */ function(SafeAppSocialPlatforms) {
	SafeAppSocialPlatforms["TWITTER"] = "TWITTER";
	SafeAppSocialPlatforms["GITHUB"] = "GITHUB";
	SafeAppSocialPlatforms["DISCORD"] = "DISCORD";
	SafeAppSocialPlatforms["TELEGRAM"] = "TELEGRAM";
	return SafeAppSocialPlatforms;
}({});
export let SafeAppFeatures = /* @__PURE__ */ function(SafeAppFeatures) {
	SafeAppFeatures["BATCHED_TRANSACTIONS"] = "BATCHED_TRANSACTIONS";
	return SafeAppFeatures;
}({});
export let FEATURES = /* @__PURE__ */ function(FEATURES) {
	FEATURES["ERC721"] = "ERC721";
	FEATURES["SAFE_APPS"] = "SAFE_APPS";
	FEATURES["CONTRACT_INTERACTION"] = "CONTRACT_INTERACTION";
	FEATURES["DOMAIN_LOOKUP"] = "DOMAIN_LOOKUP";
	FEATURES["SPENDING_LIMIT"] = "SPENDING_LIMIT";
	FEATURES["EIP1559"] = "EIP1559";
	FEATURES["SAFE_TX_GAS_OPTIONAL"] = "SAFE_TX_GAS_OPTIONAL";
	FEATURES["TX_SIMULATION"] = "TX_SIMULATION";
	FEATURES["EIP1271"] = "EIP1271";
	return FEATURES;
}({});
export let ImplementationVersionState = /* @__PURE__ */ function(ImplementationVersionState) {
	ImplementationVersionState["UP_TO_DATE"] = "UP_TO_DATE";
	ImplementationVersionState["OUTDATED"] = "OUTDATED";
	ImplementationVersionState["UNKNOWN"] = "UNKNOWN";
	return ImplementationVersionState;
}({});
export let DeviceType = /* @__PURE__ */ function(DeviceType) {
	DeviceType["ANDROID"] = "ANDROID";
	DeviceType["IOS"] = "IOS";
	DeviceType["WEB"] = "WEB";
	return DeviceType;
}({});
export let NativeStakingStatus = /* @__PURE__ */ function(NativeStakingStatus) {
	NativeStakingStatus["NOT_STAKED"] = "NOT_STAKED";
	NativeStakingStatus["ACTIVATING"] = "ACTIVATING";
	NativeStakingStatus["DEPOSIT_IN_PROGRESS"] = "DEPOSIT_IN_PROGRESS";
	NativeStakingStatus["ACTIVE"] = "ACTIVE";
	NativeStakingStatus["EXIT_REQUESTED"] = "EXIT_REQUESTED";
	NativeStakingStatus["EXITING"] = "EXITING";
	NativeStakingStatus["EXITED"] = "EXITED";
	NativeStakingStatus["SLASHED"] = "SLASHED";
	return NativeStakingStatus;
}({});
export let DurationType = /* @__PURE__ */ function(DurationType) {
	DurationType["AUTO"] = "AUTO";
	DurationType["LIMIT_DURATION"] = "LIMIT_DURATION";
	return DurationType;
}({});
export let GAS_PRICE_TYPE = /* @__PURE__ */ function(GAS_PRICE_TYPE) {
	GAS_PRICE_TYPE["ORACLE"] = "ORACLE";
	GAS_PRICE_TYPE["FIXED"] = "FIXED";
	GAS_PRICE_TYPE["FIXED_1559"] = "FIXED1559";
	GAS_PRICE_TYPE["UNKNOWN"] = "UNKNOWN";
	return GAS_PRICE_TYPE;
}({});
