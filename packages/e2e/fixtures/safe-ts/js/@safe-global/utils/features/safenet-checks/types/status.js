/**
* Full lifecycle status. `AWAITING_VERIFICATION` and `VERIFICATION_FAILED` are
* internal-only — {@link toPublicStatus} folds them into the public set, and
* `VERIFICATION_FAILED` never becomes `BENIGN`.
*/
export let CheckStatus = /* @__PURE__ */ function(CheckStatus) {
	/** Proposed onchain, no oracle activity yet. */
	CheckStatus["SUBMITTED"] = "SUBMITTED";
	/** Oracle request opened / sentinels active, pre-deadline, no verdict. */
	CheckStatus["IN_PROGRESS"] = "IN_PROGRESS";
	/** Attested onchain but the FROST signature has not been verified yet. */
	CheckStatus["AWAITING_VERIFICATION"] = "AWAITING_VERIFICATION";
	/** Attested, but the FROST signature failed verification (terminal). */
	CheckStatus["VERIFICATION_FAILED"] = "VERIFICATION_FAILED";
	/** Attested AND cryptographically verified. The only green state. */
	CheckStatus["BENIGN"] = "BENIGN";
	/** A negative verdict was observed (rejected / disapproved). */
	CheckStatus["MALICIOUS"] = "MALICIOUS";
	/** A sentinel flagged the transaction and its dispute is open: no ruling, no timeout yet. */
	CheckStatus["DISPUTED"] = "DISPUTED";
	/** Deadline passed without a resolving verdict (includes an arbitration that ended without a ruling). */
	CheckStatus["TIMED_OUT"] = "TIMED_OUT";
	/** The reader could not determine state (RPC/config failure). */
	CheckStatus["UNAVAILABLE"] = "UNAVAILABLE";
	return CheckStatus;
}({});
/**
* Map an internal status to its public projection: `AWAITING_VERIFICATION`
* reads as still-working, `VERIFICATION_FAILED` as `TIMED_OUT` — an attestation
* that cannot be trusted is not-completed, never safe.
*/
export const toPublicStatus = (status) => {
	switch (status) {
		case CheckStatus.AWAITING_VERIFICATION: return CheckStatus.IN_PROGRESS;
		case CheckStatus.VERIFICATION_FAILED: return CheckStatus.TIMED_OUT;
		default: return status;
	}
};
/** Result of verifying an attestation's FROST signature. */
export let AttestationVerificationStatus = /* @__PURE__ */ function(AttestationVerificationStatus) {
	/** No attestation present, or verification not yet attempted. */
	AttestationVerificationStatus["UNVERIFIED"] = "UNVERIFIED";
	/** Group key not yet available — retryable, not terminal. */
	AttestationVerificationStatus["PENDING"] = "PENDING";
	/** Signature verified against the epoch group key. */
	AttestationVerificationStatus["VERIFIED"] = "VERIFIED";
	/** Signature did not verify — terminal, must never render as BENIGN. */
	AttestationVerificationStatus["INVALID"] = "INVALID";
	return AttestationVerificationStatus;
}({});
export const UNVERIFIED_ATTESTATION = {
	status: AttestationVerificationStatus.UNVERIFIED,
	signatureId: null,
	message: null
};
