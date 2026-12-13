import { faker } from "../../stubs/@faker-js__faker.js";
import { checksumAddress } from "../../@safe-global/utils/utils/addresses.js";
import { TransactionInfoType, TransactionStatus, TransferDirection, TransactionTokenType } from "../../@safe-global/store/gateway/types.js";
import { Builder } from "../Builder.js";
const addressInfoBuilder = () => {
	return Builder.new().with({
		value: checksumAddress(faker.finance.ethereumAddress()),
		name: faker.word.words(),
		logoUri: faker.image.url()
	});
};
export const multisigConfirmationBuilder = () => {
	return Builder.new().with({
		signer: addressInfoBuilder().build(),
		signature: faker.string.hexadecimal({ length: 130 }),
		submittedAt: faker.date.recent().getTime()
	});
};
export const multisigExecutionDetailsBuilder = () => {
	const signer = addressInfoBuilder().build();
	return Builder.new().with({
		type: "MULTISIG",
		submittedAt: faker.date.recent().getTime(),
		nonce: faker.number.int({
			min: 0,
			max: 1e3
		}),
		safeTxGas: "0",
		baseGas: "0",
		gasPrice: "0",
		gasToken: checksumAddress("0x0000000000000000000000000000000000000000"),
		refundReceiver: addressInfoBuilder().build(),
		safeTxHash: faker.string.hexadecimal({ length: 64 }),
		executor: null,
		signers: [signer],
		confirmationsRequired: 1,
		confirmations: [multisigConfirmationBuilder().with({ signer }).build()],
		rejectors: [],
		gasTokenInfo: null,
		trusted: true,
		proposer: signer,
		proposedByDelegate: null
	});
};
export const moduleExecutionDetailsBuilder = () => {
	return Builder.new().with({
		type: "MODULE",
		address: addressInfoBuilder().build()
	});
};
export const transactionDataBuilder = () => {
	return Builder.new().with({
		hexData: null,
		dataDecoded: null,
		to: addressInfoBuilder().build(),
		value: "0",
		operation: 0,
		trustedDelegateCallTarget: null,
		addressInfoIndex: null,
		tokenInfoIndex: null
	});
};
export const transactionDetailsBuilder = () => {
	return Builder.new().with({
		txId: `multisig_0x${faker.string.hexadecimal({ length: 40 })}_0x${faker.string.hexadecimal({ length: 64 })}`,
		safeAddress: checksumAddress(faker.finance.ethereumAddress()),
		txStatus: TransactionStatus.AWAITING_CONFIRMATIONS,
		txInfo: {
			type: TransactionInfoType.TRANSFER,
			sender: addressInfoBuilder().build(),
			recipient: addressInfoBuilder().build(),
			direction: TransferDirection.OUTGOING,
			transferInfo: {
				type: TransactionTokenType.NATIVE_COIN,
				value: faker.number.bigInt({
					min: 1n,
					max: 10n ** 18n
				}).toString()
			}
		},
		txData: transactionDataBuilder().build(),
		detailedExecutionInfo: multisigExecutionDetailsBuilder().build(),
		executedAt: null,
		txHash: null,
		safeAppInfo: null,
		note: null
	});
};
