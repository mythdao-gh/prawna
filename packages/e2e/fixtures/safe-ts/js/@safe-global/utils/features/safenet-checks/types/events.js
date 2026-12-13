export let CheckEventType = /* @__PURE__ */ function(CheckEventType) {
	/** Consensus `TransactionProposed` from the unified oracle pair (`safeId` + oracle). */
	CheckEventType["ORACLE_PROPOSED"] = "ORACLE_PROPOSED";
	/** Consensus `TransactionAttested` from the oracle pair — carries the FROST signature. */
	CheckEventType["ORACLE_ATTESTED"] = "ORACLE_ATTESTED";
	/** Sentinel `NewRequest` — carries the per-check deadline block. */
	CheckEventType["REQUEST_CREATED"] = "REQUEST_CREATED";
	/** Sentinel `Committed` — a blind commitment; the verdict arrives with the reveal. */
	CheckEventType["SENTINEL_COMMITTED"] = "SENTINEL_COMMITTED";
	/** Sentinel `Revealed` — carries the per-sentinel verdict. */
	CheckEventType["SENTINEL_REVEALED"] = "SENTINEL_REVEALED";
	/** `OracleResult` — the oracle's final approved flag. */
	CheckEventType["ORACLE_RESULT"] = "ORACLE_RESULT";
	/** `DisputeResolved` — a frozen/contested request was resolved. */
	CheckEventType["DISPUTE_RESOLVED"] = "DISPUTE_RESOLVED";
	CheckEventType["DISPUTE_TRIGGERED"] = "DISPUTE_TRIGGERED";
	CheckEventType["DISPUTE_OUT_OF_SCOPE"] = "DISPUTE_OUT_OF_SCOPE";
	CheckEventType["ARBITRATION_TIMED_OUT"] = "ARBITRATION_TIMED_OUT";
	CheckEventType["REQUEST_TIMED_OUT"] = "REQUEST_TIMED_OUT";
	return CheckEventType;
}({});
/**
* `DisputeResolved.outcome` values: `SentinelOracleRequest.State` indexes (`NONE` = 0).
* `resolveDispute` emits only these two; timeouts and out-of-scope rulings emit their own events.
*/
export let DisputeOutcome = /* @__PURE__ */ function(DisputeOutcome) {
	DisputeOutcome[DisputeOutcome["RESOLVED_APPROVED"] = 3] = "RESOLVED_APPROVED";
	DisputeOutcome[DisputeOutcome["RESOLVED_DENIED"] = 4] = "RESOLVED_DENIED";
	return DisputeOutcome;
}({});
/** `SentinelOracleRequest.State`, as the oracle's `getRequest` reports it. */
export let OracleRequestState = /* @__PURE__ */ function(OracleRequestState) {
	OracleRequestState[OracleRequestState["NONE"] = 0] = "NONE";
	OracleRequestState[OracleRequestState["PENDING"] = 1] = "PENDING";
	OracleRequestState[OracleRequestState["FROZEN"] = 2] = "FROZEN";
	OracleRequestState[OracleRequestState["RESOLVED_APPROVED"] = 3] = "RESOLVED_APPROVED";
	OracleRequestState[OracleRequestState["RESOLVED_DENIED"] = 4] = "RESOLVED_DENIED";
	OracleRequestState[OracleRequestState["TIMED_OUT"] = 5] = "TIMED_OUT";
	return OracleRequestState;
}({});
