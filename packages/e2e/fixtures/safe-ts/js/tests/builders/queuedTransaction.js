import { faker } from "../../stubs/@faker-js__faker.js";
import { Builder } from "../Builder.js";
export function multisigExecutionInfoBuilder() {
	return Builder.new().with({
		type: "MULTISIG",
		nonce: faker.number.int({ max: 1e3 }),
		confirmationsRequired: 2,
		confirmationsSubmitted: 1,
		missingSigners: []
	});
}
/** A queued multisig transaction summary, as CGW lists it in the queue */
export function multisigTransactionBuilder() {
	return Builder.new().with({
		id: `multisig_${faker.finance.ethereumAddress()}_${faker.string.hexadecimal({
			length: 64,
			casing: "lower"
		})}`,
		timestamp: faker.date.past().getTime(),
		txStatus: "AWAITING_CONFIRMATIONS",
		txInfo: {
			type: "Custom",
			to: { value: faker.finance.ethereumAddress() },
			dataSize: "0",
			value: "0",
			isCancellation: false,
			methodName: null
		},
		executionInfo: multisigExecutionInfoBuilder().build()
	});
}
export function queuedTransactionItem(transaction, conflictType = "None") {
	return {
		type: "TRANSACTION",
		transaction,
		conflictType
	};
}
/** A transaction of the Workspace queue, which CGW sends with its Workspace note: none by default */
export function spaceQueuedTransactionItem(transaction, conflictType = "None", note = null) {
	return {
		...queuedTransactionItem(transaction, conflictType),
		note
	};
}
