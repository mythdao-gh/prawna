import { DetailedExecutionInfoType, TransactionInfoType } from "../../@safe-global/store/gateway/types.js";
import { Builder } from "../Builder.js";
import { faker } from "../../stubs/@faker-js__faker.js";
import { ZERO_ADDRESS } from "../../@safe-global/utils/utils/constants.js";
import { Operation } from "../../@safe-global/store/gateway/types.js";
import { TransactionStatus } from "../../stubs/@safe-global__safe-apps-sdk.js";
// TODO: Convert to builder
export const createSafeTx = (data = "0x") => {
	return {
		data: {
			to: "0x0000000000000000000000000000000000000000",
			value: "0x0",
			data,
			operation: 0,
			nonce: 100
		},
		signatures: new Map([]),
		addSignature: function(sig) {
			this.signatures.set(sig.signer, sig);
		},
		encodedSignatures: function() {
			return Array.from(this.signatures).map(([, sig]) => {
				return [sig.signer, sig.data].join(" = ");
			}).join("; ");
		}
	};
};
export function safeTxBuilder() {
	return Builder.new().with({
		data: safeTxDataBuilder().build(),
		signatures: new Map([]),
		addSignature: function(sig) {
			this.signatures.set(sig.signer, sig);
		},
		encodedSignatures: function() {
			return Array.from(this.signatures).map(([, sig]) => {
				return [sig.signer, sig.data].join(" = ");
			}).join("; ");
		}
	});
}
export function safeTxDataBuilder() {
	return Builder.new().with({
		to: faker.finance.ethereumAddress(),
		value: "0x0",
		data: faker.string.hexadecimal({ length: faker.number.int({ max: 500 }) }),
		operation: 0,
		nonce: faker.number.int(),
		safeTxGas: faker.number.toString(),
		gasPrice: faker.number.toString(),
		gasToken: ZERO_ADDRESS,
		baseGas: faker.number.toString(),
		refundReceiver: faker.finance.ethereumAddress()
	});
}
export function safeSignatureBuilder() {
	return Builder.new().with({
		signer: faker.finance.ethereumAddress(),
		data: faker.string.hexadecimal({ length: faker.number.int({ max: 500 }) })
	});
}
export function safeTxSummaryBuilder() {
	return Builder.new().with({
		id: `multisig_${faker.string.hexadecimal({ length: 40 })}_${faker.string.hexadecimal({ length: 64 })}`,
		executionInfo: executionInfoBuilder().build(),
		txInfo: txInfoBuilder().build(),
		txStatus: faker.helpers.enumValue(TransactionStatus)
	});
}
export function executionInfoBuilder() {
	const num1 = faker.number.int({
		min: 1,
		max: 10
	});
	const num2 = faker.number.int({
		min: 1,
		max: 10
	});
	return Builder.new().with({
		nonce: faker.number.int(),
		type: DetailedExecutionInfoType.MULTISIG,
		confirmationsRequired: Math.max(num1, num2),
		confirmationsSubmitted: Math.min(num1, num2),
		missingSigners: Array.from({ length: Math.min(num1, num2) }).map(() => ({ value: faker.finance.ethereumAddress() }))
	});
}
export function txInfoBuilder() {
	const mockData = faker.string.hexadecimal({ length: {
		min: 0,
		max: 128
	} });
	return Builder.new().with({
		type: TransactionInfoType.CUSTOM,
		dataSize: mockData.length.toString(),
		isCancellation: false,
		methodName: faker.string.alpha(),
		to: { value: faker.finance.ethereumAddress() },
		value: faker.number.bigInt({
			min: 0,
			max: 10n ** 18n
		}).toString()
	});
}
export function txDataBuilder() {
	return Builder.new().with({
		hexData: faker.string.hexadecimal({ length: faker.number.int({ max: 128 }) }),
		to: { value: faker.finance.ethereumAddress() },
		addressInfoIndex: {},
		value: faker.string.numeric({ length: {
			min: 1,
			max: 1e3
		} }),
		operation: faker.helpers.enumValue(Operation),
		trustedDelegateCallTarget: true,
		dataDecoded: undefined
	});
}
