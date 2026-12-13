import { faker } from "../../../../../stubs/@faker-js__faker.js";
import { keccak256, toBeHex, ZeroAddress } from "../../../../../stubs/ethers.js";
import { consensusInterface, sentinelInterface } from "../abi.js";
/**
* Faker builders that ABI-encode the real event fragments into raw logs. Since
* they encode through the exact `Interface`s the decoder uses, a decode of their
* output round-trips the true onchain wire format. These builders are the ONLY
* source of synthetic test data — the derived `checkEvents` factories decode
* their output, and the lifecycle tests build sequences from them directly.
*/
let logCounter = 0;
/** Reset the auto-increment block/logIndex counter for deterministic fixtures. */
export const resetLogCounter = () => {
	logCounter = 0;
};
const hash = () => faker.string.hexadecimal({
	length: 64,
	prefix: "0x",
	casing: "lower"
});
const addr = () => faker.finance.ethereumAddress();
const encode = (iface, name, values, meta, address) => {
	const { data, topics } = iface.encodeEventLog(name, values);
	const step = logCounter++;
	return {
		address,
		topics,
		data,
		blockNumber: meta.blockNumber ?? 100 + step,
		logIndex: meta.logIndex ?? step,
		transactionHash: meta.transactionHash ?? hash()
	};
};
const CONSENSUS = "0x223624cBF099e5a8f8cD5aF22aFa424a1d1acEE9";
const ORACLE = "0x00000000000000000000000000000000000000AA";
/** keccak256 of empty `oracleData` — what every current proposal carries. */
export const EMPTY_ORACLE_DATA_HASH = keccak256("0x");
/** Pack a `SafeId.T`: `chainId << 160 | safe`. */
const safeId = (chainId, safe) => toBeHex(chainId << 160n | BigInt(safe), 32);
const txTuple = (chainId, safe) => [
	chainId,
	safe,
	addr(),
	0n,
	"0x",
	0,
	0n,
	0n,
	0n,
	ZeroAddress,
	ZeroAddress,
	faker.number.bigInt({
		min: 0n,
		max: 1000n
	})
];
// --- Consensus (unified oracle pair) -------------------------------------------
export const buildOracleProposedLog = (spec = {}, meta = {}) => {
	const chainId = spec.chainId ?? 100n;
	const safe = spec.safe ?? addr();
	return encode(consensusInterface, "TransactionProposed", [
		spec.safeTxHash ?? hash(),
		safeId(chainId, safe),
		spec.oracle ?? ORACLE,
		spec.epoch ?? 1n,
		spec.oracleData ?? "0x",
		txTuple(chainId, safe)
	], meta, CONSENSUS);
};
export const buildOracleAttestedLog = (spec = {}, meta = {}) => {
	const r = spec.r ?? {
		x: faker.number.bigInt(),
		y: faker.number.bigInt()
	};
	return encode(consensusInterface, "TransactionAttested", [
		spec.safeTxHash ?? hash(),
		safeId(spec.chainId ?? 100n, spec.safe ?? addr()),
		spec.oracle ?? ORACLE,
		spec.epoch ?? 1n,
		spec.oracleDataHash ?? EMPTY_ORACLE_DATA_HASH,
		spec.signatureId ?? hash(),
		[[r.x, r.y], spec.z ?? faker.number.bigInt()]
	], meta, CONSENSUS);
};
// --- Sentinel oracle ------------------------------------------------------------
export const buildNewRequestLog = (spec = {}, meta = {}) => encode(sentinelInterface, "NewRequest", [
	spec.requestId ?? hash(),
	spec.sponsor ?? addr(),
	spec.fee ?? 1000n,
	spec.bondTarget ?? 10000n,
	spec.daoFeeShare ?? 10000n,
	spec.slashAmount ?? 100n,
	spec.commitDeadline ?? 150n,
	spec.revealDeadline ?? 160n
], meta, ORACLE);
export const buildCommittedLog = (spec = {}, meta = {}) => encode(sentinelInterface, "Committed", [
	spec.requestId ?? hash(),
	spec.sentinel ?? addr(),
	spec.bondAmount ?? 5000n
], meta, ORACLE);
export const buildRevealedLog = (spec = {}, meta = {}) => encode(sentinelInterface, "Revealed", [
	spec.requestId ?? hash(),
	spec.sentinel ?? addr(),
	spec.approved ?? true,
	spec.bondAmount ?? 5000n,
	spec.reason ?? ""
], meta, ORACLE);
export const buildOracleResultLog = (spec = {}, meta = {}) => encode(sentinelInterface, "OracleResult", [
	spec.requestId ?? hash(),
	spec.sponsor ?? addr(),
	spec.result ?? "0x",
	spec.approved ?? true
], meta, ORACLE);
export const buildDisputeResolvedLog = (spec = {}, meta = {}) => encode(sentinelInterface, "DisputeResolved", [
	spec.requestId ?? hash(),
	spec.outcome ?? 0,
	spec.slashed ?? 0n,
	spec.reason ?? ""
], meta, ORACLE);
export const buildDisputeTriggeredLog = (spec = {}, meta = {}) => encode(sentinelInterface, "DisputeTriggered", [spec.requestId ?? hash(), spec.deadline ?? 200n], meta, ORACLE);
export const buildArbitrationTimedOutLog = (spec = {}, meta = {}) => encode(sentinelInterface, "ArbitrationTimedOut", [spec.requestId ?? hash()], meta, ORACLE);
// --- Lifecycle sequence -------------------------------------------------------
/** A full commit-reveal lifecycle: proposed → request → commit → reveal → result → attestation. */
export const buildLifecycle = (opts = {}) => {
	const safeTxHash = opts.safeTxHash ?? hash();
	const requestId = opts.requestId ?? hash();
	const oracle = opts.oracle ?? ORACLE;
	const epoch = opts.epoch ?? 1n;
	return [
		buildOracleProposedLog({
			safeTxHash,
			epoch,
			oracle
		}),
		buildNewRequestLog({
			requestId,
			revealDeadline: opts.revealDeadline ?? 160n
		}),
		buildCommittedLog({ requestId }),
		buildRevealedLog({
			requestId,
			approved: true
		}),
		buildOracleResultLog({
			requestId,
			approved: true
		}),
		buildOracleAttestedLog({
			safeTxHash,
			epoch,
			oracle
		})
	];
};
