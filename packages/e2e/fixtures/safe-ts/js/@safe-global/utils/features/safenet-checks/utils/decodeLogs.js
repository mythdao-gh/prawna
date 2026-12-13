import { keccak256 } from "../../../../../stubs/ethers.js";
import { TOPICS } from "../abi.js";
import { CheckEventType } from "../types/index.js";
const str = (value) => typeof value === "bigint" ? value.toString() : String(value);
const ADDRESS_MASK = (1n << 160n) - 1n;
/** Unpack a `SafeId.T` (`chainId << 160 | safe`) into its two parts. */
const unpackSafeId = (safeId) => {
	const packed = BigInt(safeId);
	return {
		chainId: (packed >> 160n).toString(),
		safe: `0x${(packed & ADDRESS_MASK).toString(16).padStart(40, "0")}`
	};
};
/**
* Decode raw Safenet logs into normalized, Redux-serializable events.
*
* Pure and total: unknown topics are skipped and any malformed log is dropped
* rather than throwing, so a single bad log can never break a poll. Order is
* preserved from the input; callers sort by (blockNumber, logIndex).
*/
export const decodeLogs = (logs) => {
	const events = [];
	for (const log of logs) {
		const event = decodeOne(log);
		if (event) events.push(event);
	}
	return events;
};
const decodeOne = (log) => {
	try {
		const topic0 = log.topics[0];
		if (!topic0) return null;
		const dispatch = TOPICS[topic0];
		if (!dispatch) return null;
		const parsed = dispatch.iface.parseLog({
			topics: [...log.topics],
			data: log.data
		});
		if (!parsed) return null;
		return normalize(dispatch, parsed.args, log);
	} catch {
		return null;
	}
};
const normalize = (dispatch, args, log) => {
	const base = {
		blockNumber: log.blockNumber,
		logIndex: log.logIndex,
		transactionHash: log.transactionHash
	};
	switch (dispatch.type) {
		case CheckEventType.ORACLE_PROPOSED:
 // The event has no top-level chainId/safe; the transaction tuple carries both.
		return {
			...base,
			type: CheckEventType.ORACLE_PROPOSED,
			safeTxHash: args.safeTxHash,
			chainId: str(args.transaction.chainId),
			safe: args.transaction.safe,
			epoch: str(args.epoch),
			oracle: args.oracle,
			oracleDataHash: keccak256(args.oracleData)
		};
		case CheckEventType.ORACLE_ATTESTED: {
			// The attested event carries no transaction tuple; safeId packs chainId+safe.
			const id = unpackSafeId(args.safeId);
			return {
				...base,
				type: CheckEventType.ORACLE_ATTESTED,
				safeTxHash: args.safeTxHash,
				chainId: id.chainId,
				safe: id.safe,
				epoch: str(args.epoch),
				oracle: args.oracle,
				signatureId: args.signatureId,
				attestation: {
					r: {
						x: str(args.attestation.r.x),
						y: str(args.attestation.r.y)
					},
					z: str(args.attestation.z)
				},
				oracleDataHash: args.oracleDataHash
			};
		}
		case CheckEventType.REQUEST_CREATED: return {
			...base,
			type: CheckEventType.REQUEST_CREATED,
			requestId: args.requestId,
			proposer: args.sponsor,
			fee: str(args.fee),
			bondTarget: str(args.bondTarget),
			deadlineBlock: str(args.revealDeadline),
			commitDeadlineBlock: str(args.commitDeadline)
		};
		case CheckEventType.SENTINEL_COMMITTED: return {
			...base,
			type: CheckEventType.SENTINEL_COMMITTED,
			requestId: args.requestId,
			sentinel: args.sentinel,
			bondAmount: str(args.bondAmount)
		};
		case CheckEventType.SENTINEL_REVEALED: return {
			...base,
			type: CheckEventType.SENTINEL_REVEALED,
			requestId: args.requestId,
			sentinel: args.sentinel,
			approved: Boolean(args.approved),
			bondAmount: str(args.bondAmount),
			reason: args.reason
		};
		case CheckEventType.ORACLE_RESULT: return {
			...base,
			type: CheckEventType.ORACLE_RESULT,
			requestId: args.requestId,
			proposer: args.sponsor,
			approved: Boolean(args.approved),
			result: args.result
		};
		case CheckEventType.DISPUTE_RESOLVED: return {
			...base,
			type: CheckEventType.DISPUTE_RESOLVED,
			requestId: args.requestId,
			outcome: Number(args.outcome),
			slashed: str(args.slashed)
		};
		case CheckEventType.DISPUTE_TRIGGERED: return {
			...base,
			type: CheckEventType.DISPUTE_TRIGGERED,
			requestId: args.requestId,
			deadlineBlock: str(args.deadline)
		};
		case CheckEventType.DISPUTE_OUT_OF_SCOPE:
		case CheckEventType.ARBITRATION_TIMED_OUT:
		case CheckEventType.REQUEST_TIMED_OUT: return {
			...base,
			type: dispatch.type,
			requestId: args.requestId
		};
		default: return null;
	}
};
