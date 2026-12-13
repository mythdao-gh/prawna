import { faker } from "../../../../stubs/@faker-js__faker.js";
import { checksumAddress } from "../../../../@safe-global/utils/utils/addresses.js";
import recoveryStore from "../../components/RecoveryContext.js";
import { RecoveryEvent, RecoveryTxType } from "../../services/recoveryEvents.js";
const DAY_IN_MS = 24 * 60 * 60 * 1e3;
export const NOW = Date.now();
export const RECOVERY_SCENARIOS = {
	waiting: { validFrom: NOW + DAY_IN_MS },
	executable: {
		validFrom: NOW - DAY_IN_MS,
		expiresAt: NOW + DAY_IN_MS
	},
	executableWithoutExpiry: {
		validFrom: NOW - DAY_IN_MS,
		expiresAt: null
	},
	executableBeyondMaxDate: {
		validFrom: NOW - DAY_IN_MS,
		expiresAt: BigInt(NOW - 2 * DAY_IN_MS) + BigInt(DAY_IN_MS) * BigInt(1e9)
	},
	expired: {
		validFrom: NOW - 2 * DAY_IN_MS,
		expiresAt: NOW - DAY_IN_MS
	},
	notNext: {
		validFrom: NOW - DAY_IN_MS,
		queueNonce: 1,
		modifierTxNonce: 0
	},
	notNextWaiting: {
		validFrom: NOW + DAY_IN_MS,
		queueNonce: 1,
		modifierTxNonce: 0
	},
	processing: {
		validFrom: NOW - DAY_IN_MS,
		pendingStatus: RecoveryEvent.PROCESSING
	},
	processed: {
		validFrom: NOW - DAY_IN_MS,
		pendingStatus: RecoveryEvent.PROCESSED
	},
	expiredProcessing: {
		validFrom: NOW - 2 * DAY_IN_MS,
		expiresAt: NOW - DAY_IN_MS,
		pendingStatus: RecoveryEvent.PROCESSING
	}
};
const fakeAddress = () => checksumAddress(faker.finance.ethereumAddress());
const fakeHash = () => faker.string.hexadecimal({
	length: 64,
	casing: "lower"
});
function createRecoveryQueueItem({ validFrom, expiresAt = null, queueNonce = 0 }) {
	const item = {
		address: fakeAddress(),
		transactionHash: fakeHash(),
		timestamp: BigInt(validFrom - DAY_IN_MS),
		validFrom: BigInt(validFrom),
		expiresAt: expiresAt === null ? null : BigInt(expiresAt),
		isMalicious: false,
		executor: fakeAddress(),
		args: {
			queueNonce: BigInt(queueNonce),
			txHash: fakeHash(),
			to: fakeAddress(),
			value: BigInt(0),
			operation: BigInt(0),
			data: "0x"
		}
	};
	return item;
}
function toDelayModifier(item, txNonce) {
	return {
		address: item.address,
		recoverers: [fakeAddress()],
		expiry: BigInt(0),
		delay: BigInt(0),
		txNonce: BigInt(txNonce),
		queueNonce: item.args.queueNonce + BigInt(1),
		queue: [item]
	};
}
function toPendingTxs(item, status) {
	return status ? { [item.args.txHash]: {
		status,
		txType: RecoveryTxType.EXECUTION
	} } : {};
}
/**
* Puts a recovery proposal for the given scenario into the recovery store.
*
* @param name - the state the proposal is in, relative to {@link NOW}
* @returns the queued proposal, as the components receive it
*/
export function seedRecoveryScenario(name) {
	const scenario = RECOVERY_SCENARIOS[name];
	const item = createRecoveryQueueItem(scenario);
	const txNonce = scenario.modifierTxNonce ?? scenario.queueNonce ?? 0;
	recoveryStore.setStore({
		state: [
			[toDelayModifier(item, txNonce)],
			undefined,
			false
		],
		pending: toPendingTxs(item, scenario.pendingStatus)
	});
	return item;
}
