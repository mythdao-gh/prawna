import { faker } from "../../../stubs/@faker-js__faker.js";
import { AttestationVerificationStatus, CheckStatus } from "../../../@safe-global/utils/features/safenet-checks/index.js";
import { arbitrationTimedOutEvent, attestedEvent, buildBenignSnapshot, buildSnapshot, disputeTriggeredEvent, requestCreatedEvent, sentinelRevealedEvent } from "../../../@safe-global/utils/features/safenet-checks/builders/index.js";
faker.seed(1);
export const STORY_SAFE_TX_HASH = `0x${"cd".repeat(32)}`;
export const STORY_CHAIN_ID = "1";
export const STORY_SUBMITTED_AT = 177e10;
const sentinel = (index) => `0x${String(index + 1).padStart(40, "0")}`;
const reveals = (votes) => votes.map((reason, index) => sentinelRevealedEvent({
	sentinel: sentinel(index),
	approved: reason === null,
	reason: reason ?? "",
	blockNumber: 486e5 + index,
	logIndex: 0
}));
/** Votes from the live Gnosis examples (2026-10-06); `null` approves, `unrecognised` is illustrative. */
export const SAFENET_EXAMPLE_VOTES = {
	settingsChange: ["R-4.1", "R-4.1"],
	delegateCallAndSettings: [
		"R-4.2",
		"R-4.2",
		"R-4.1"
	],
	delegateCall: ["R-4.2", "R-4.2"],
	approvalAndSpender: [
		"R-4.5",
		"R-4.5",
		"R-4.4",
		"R-4.5"
	],
	excessiveApproval: [
		"R-4.5",
		"R-4.5",
		"R-4.5"
	],
	blocklisted: ["R-4.6"],
	councilDenial: [null, "R-4.1"],
	openDispute: [null, "R-4.3"],
	unrecognised: ["R-9.9", "R-9.9"]
};
export const exampleSnapshot = (status, over = {}) => {
	if (status === CheckStatus.BENIGN) {
		const attested = attestedEvent({ safeTxHash: STORY_SAFE_TX_HASH });
		return buildBenignSnapshot({
			safeTxHash: STORY_SAFE_TX_HASH,
			events: [attested],
			attestation: {
				status: AttestationVerificationStatus.VERIFIED,
				signatureId: attested.signatureId,
				message: null
			},
			...over
		});
	}
	return buildSnapshot({
		safeTxHash: STORY_SAFE_TX_HASH,
		status,
		attestedAtMs: null,
		...over
	});
};
export const rejectedSnapshot = (votes, status = CheckStatus.MALICIOUS) => exampleSnapshot(status, { events: reveals(votes) });
/** In progress with head and reveal deadline blocks set (for story fixtures). */
export const inProgressWithDeadline = () => exampleSnapshot(CheckStatus.IN_PROGRESS, {
	headBlock: "48600000",
	deadlineBlock: "48600024",
	events: [requestCreatedEvent({
		blockNumber: 48599976,
		deadlineBlock: "48600024"
	})]
});
const DISPUTE_REQUEST_ID = `0x${"ef".repeat(32)}`;
const DISPUTE_DEADLINE_BLOCK = "49322741";
/** Example #8: the sentinels split and the dispute is open, with about 28 days of arbitration ahead. */
export const openDisputeSnapshot = () => exampleSnapshot(CheckStatus.DISPUTED, {
	headBlock: "48838950",
	deadlineBlock: DISPUTE_DEADLINE_BLOCK,
	events: [...reveals(SAFENET_EXAMPLE_VOTES.openDispute), disputeTriggeredEvent({
		requestId: DISPUTE_REQUEST_ID,
		blockNumber: 48838901,
		deadlineBlock: DISPUTE_DEADLINE_BLOCK
	})]
});
/** Example #8 once arbitration ended without a ruling. */
export const timedOutDisputeSnapshot = () => {
	const open = openDisputeSnapshot();
	return exampleSnapshot(CheckStatus.TIMED_OUT, {
		headBlock: "49322750",
		deadlineBlock: open.deadlineBlock,
		events: [...open.events, arbitrationTimedOutEvent({
			requestId: DISPUTE_REQUEST_ID,
			blockNumber: 49322742
		})]
	});
};
