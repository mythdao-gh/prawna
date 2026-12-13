export let Severity = /* @__PURE__ */ function(Severity) {
	Severity["OK"] = "OK";
	Severity["INFO"] = "INFO";
	Severity["WARN"] = "WARN";
	Severity["CRITICAL"] = "CRITICAL";
	Severity["ERROR"] = "ERROR";
	return Severity;
}({});
export let StatusGroup = /* @__PURE__ */ function(StatusGroup) {
	StatusGroup["COMMON"] = "COMMON";
	StatusGroup["ADDRESS_BOOK"] = "ADDRESS_BOOK";
	StatusGroup["RECIPIENT_ACTIVITY"] = "RECIPIENT_ACTIVITY";
	StatusGroup["RECIPIENT_INTERACTION"] = "RECIPIENT_INTERACTION";
	StatusGroup["BRIDGE"] = "BRIDGE";
	StatusGroup["CONTRACT_VERIFICATION"] = "CONTRACT_VERIFICATION";
	StatusGroup["CONTRACT_INTERACTION"] = "CONTRACT_INTERACTION";
	StatusGroup["DELEGATECALL"] = "DELEGATECALL";
	StatusGroup["FALLBACK_HANDLER"] = "FALLBACK_HANDLER";
	StatusGroup["THREAT"] = "THREAT";
	StatusGroup["CUSTOM_CHECKS"] = "CUSTOM_CHECKS";
	StatusGroup["DEADLOCK"] = "DEADLOCK";
	StatusGroup["ADDRESS_POISONING"] = "ADDRESS_POISONING";
	return StatusGroup;
}({});
export let RecipientStatus = /* @__PURE__ */ function(RecipientStatus) {
	RecipientStatus["KNOWN_RECIPIENT"] = "KNOWN_RECIPIENT";
	RecipientStatus["UNKNOWN_RECIPIENT"] = "UNKNOWN_RECIPIENT";
	RecipientStatus["LOW_ACTIVITY"] = "LOW_ACTIVITY";
	RecipientStatus["NEW_RECIPIENT"] = "NEW_RECIPIENT";
	RecipientStatus["RECURRING_RECIPIENT"] = "RECURRING_RECIPIENT";
	// Client-side address-poisoning check against trusted anchors (no backend counterpart).
	// Any front- or back-end resemblance is treated as a single CRITICAL state.
	RecipientStatus["RESEMBLES_TRUSTED_ADDRESS"] = "RESEMBLES_TRUSTED_ADDRESS";
	return RecipientStatus;
}({});
export let BridgeStatus = /* @__PURE__ */ function(BridgeStatus) {
	BridgeStatus["INCOMPATIBLE_SAFE"] = "INCOMPATIBLE_SAFE";
	BridgeStatus["MISSING_OWNERSHIP"] = "MISSING_OWNERSHIP";
	BridgeStatus["UNSUPPORTED_NETWORK"] = "UNSUPPORTED_NETWORK";
	BridgeStatus["DIFFERENT_SAFE_SETUP"] = "DIFFERENT_SAFE_SETUP";
	return BridgeStatus;
}({});
export let ContractStatus = /* @__PURE__ */ function(ContractStatus) {
	ContractStatus["VERIFIED"] = "VERIFIED";
	ContractStatus["NOT_VERIFIED"] = "NOT_VERIFIED";
	ContractStatus["NOT_VERIFIED_BY_SAFE"] = "NOT_VERIFIED_BY_SAFE";
	ContractStatus["VERIFICATION_UNAVAILABLE"] = "VERIFICATION_UNAVAILABLE";
	ContractStatus["NEW_CONTRACT"] = "NEW_CONTRACT";
	ContractStatus["KNOWN_CONTRACT"] = "KNOWN_CONTRACT";
	ContractStatus["UNEXPECTED_DELEGATECALL"] = "UNEXPECTED_DELEGATECALL";
	ContractStatus["UNOFFICIAL_FALLBACK_HANDLER"] = "UNOFFICIAL_FALLBACK_HANDLER";
	return ContractStatus;
}({});
export let ThreatStatus = /* @__PURE__ */ function(ThreatStatus) {
	ThreatStatus["MALICIOUS"] = "MALICIOUS";
	ThreatStatus["MODERATE"] = "MODERATE";
	ThreatStatus["NO_THREAT"] = "NO_THREAT";
	ThreatStatus["CUSTOM_CHECKS_FAILED"] = "CUSTOM_CHECKS_FAILED";
	ThreatStatus["MASTERCOPY_CHANGE"] = "MASTERCOPY_CHANGE";
	ThreatStatus["OWNERSHIP_CHANGE"] = "OWNERSHIP_CHANGE";
	ThreatStatus["MODULE_CHANGE"] = "MODULE_CHANGE";
	ThreatStatus["HYPERNATIVE_GUARD"] = "HYPERNATIVE_GUARD";
	// 9I — client-side check: setGuard target does not implement the Guard interface (bricks pre-1.4.1 Safes)
	ThreatStatus["INVALID_GUARD"] = "INVALID_GUARD";
	// Client-side check: a CoW swap order presignature batched with calls that are not part of the order
	ThreatStatus["SWAP_WITH_OTHER_ACTIONS"] = "SWAP_WITH_OTHER_ACTIONS";
	return ThreatStatus;
}({});
export let DeadlockStatus = /* @__PURE__ */ function(DeadlockStatus) {
	DeadlockStatus["DEADLOCK_DETECTED"] = "DEADLOCK_DETECTED";
	DeadlockStatus["NESTED_SAFE_WARNING"] = "NESTED_SAFE_WARNING";
	return DeadlockStatus;
}({});
export let CommonSharedStatus = /* @__PURE__ */ function(CommonSharedStatus) {
	CommonSharedStatus["FAILED"] = "FAILED";
	return CommonSharedStatus;
}({});
// Safe-level status types (distinct from transaction-level threats)
export let SafeStatus = /* @__PURE__ */ function(SafeStatus) {
	SafeStatus["UNTRUSTED"] = "UNTRUSTED";
	return SafeStatus;
	// Future: COUNTERFACTUAL, RECOVERY_PENDING, etc.
}({});
