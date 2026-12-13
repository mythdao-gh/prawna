import { faker } from "../../../../../stubs/@faker-js__faker.js";
import { AttestationVerificationStatus, CheckStatus, UNVERIFIED_ATTESTATION } from "../types/index.js";
const hexHash = () => faker.string.hexadecimal({
	length: 64,
	prefix: "0x",
	casing: "lower"
});
/** Faker builder for a {@link SafenetCheckSnapshot} — all bigints as strings. */
export const buildSnapshot = (over = {}) => ({
	safeTxHash: hexHash(),
	chainId: "100",
	status: CheckStatus.SUBMITTED,
	requestId: null,
	epoch: null,
	oracle: null,
	deadlineBlock: null,
	headBlock: null,
	attestation: UNVERIFIED_ATTESTATION,
	attestedAtMs: null,
	timedOutAtMs: null,
	aimedAtMs: null,
	// The claim-gated default: a test asserting NO_CHECK must state the coverage
	// that licenses it.
	windowCoverage: "heuristic",
	events: [],
	...over
});
/** A snapshot in the terminal verified-BENIGN state. */
export const buildBenignSnapshot = (over = {}) => buildSnapshot({
	status: CheckStatus.BENIGN,
	attestedAtMs: 1785749985e3,
	attestation: {
		status: AttestationVerificationStatus.VERIFIED,
		signatureId: hexHash(),
		message: hexHash()
	},
	...over
});
