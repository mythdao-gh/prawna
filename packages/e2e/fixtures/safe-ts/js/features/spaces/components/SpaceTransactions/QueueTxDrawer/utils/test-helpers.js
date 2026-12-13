import { faker } from "../../../../../../stubs/@faker-js__faker.js";
import { getSafeToL2MigrationDeployment } from "../../../../../../stubs/@safe-global__safe-deployments.js";
import { checksumAddress } from "../../../../../../@safe-global/utils/utils/addresses.js";
import { erc20TokenBuilder } from "../../../../../../tests/builders/balances.js";
import { multisigExecutionInfoBuilder, multisigTransactionBuilder } from "../../../../../../tests/builders/queuedTransaction.js";
export const NATIVE = {
	decimals: 18,
	symbol: "ETH",
	logoUri: faker.image.url()
};
export const ONE_ETH = "1000000000000000000";
export const randomAddress = () => checksumAddress(faker.finance.ethereumAddress());
export const addressInfo = (name) => ({
	value: randomAddress(),
	name,
	logoUri: undefined
});
export const tokenInfo = (overrides = {}) => {
	const { address, logoUri, name, symbol } = erc20TokenBuilder().build();
	return {
		address,
		decimals: 18,
		logoUri,
		name,
		symbol,
		trusted: true,
		...overrides
	};
};
export const transferTxInfo = (transferInfo, direction = "OUTGOING") => ({
	type: "Transfer",
	sender: addressInfo(),
	recipient: addressInfo(),
	direction,
	transferInfo
});
export const settingsChangeTxInfo = (settingsInfo, overrides = {}) => ({
	type: "SettingsChange",
	dataDecoded: { method: faker.word.sample() },
	settingsInfo,
	...overrides
});
export const customTxInfo = (overrides = {}) => ({
	type: "Custom",
	to: addressInfo(),
	dataSize: "68",
	value: "0",
	isCancellation: false,
	methodName: null,
	...overrides
});
export const cancellationTxInfo = () => customTxInfo({
	isCancellation: true,
	dataSize: "0",
	methodName: null
});
export const approveHashTxInfo = (to = addressInfo()) => customTxInfo({
	to,
	methodName: "approveHash",
	dataSize: "36"
});
export const execTransactionTxInfo = (to = addressInfo()) => customTxInfo({
	to,
	methodName: "execTransaction"
});
export const migrateTxInfo = () => customTxInfo({ to: { value: checksumAddress(getSafeToL2MigrationDeployment().defaultAddress) } });
export const swapOrderTxInfo = (overrides = {}) => ({
	type: "SwapOrder",
	uid: faker.string.hexadecimal({ length: 112 }),
	status: "open",
	kind: "sell",
	orderClass: "market",
	validUntil: Math.floor(faker.date.future().getTime() / 1e3),
	sellAmount: ONE_ETH,
	buyAmount: "3000000000",
	sellToken: tokenInfo({
		symbol: "WETH",
		decimals: 18
	}),
	buyToken: tokenInfo({
		symbol: "USDC",
		decimals: 6
	}),
	executedFeeToken: tokenInfo({
		symbol: "USDC",
		decimals: 6
	}),
	...overrides
});
export const twapOrderTxInfo = (overrides = {}) => ({
	type: "TwapOrder",
	status: "open",
	kind: "sell",
	validUntil: Math.floor(faker.date.future().getTime() / 1e3),
	sellAmount: ONE_ETH,
	buyAmount: "3000000000",
	sellToken: tokenInfo({
		symbol: "WETH",
		decimals: 18
	}),
	buyToken: tokenInfo({
		symbol: "USDC",
		decimals: 6
	}),
	numberOfParts: "4",
	executedFeeToken: tokenInfo({
		symbol: "USDC",
		decimals: 6
	}),
	...overrides
});
export const lifiSwapTxInfo = () => ({
	type: "Swap",
	recipient: addressInfo(),
	fees: null,
	fromToken: tokenInfo({
		symbol: "DAI",
		decimals: 18
	}),
	fromAmount: "2000000000000000000",
	toToken: tokenInfo({
		symbol: "USDC",
		decimals: 6
	}),
	toAmount: "1990000",
	lifiExplorerUrl: null
});
export const bridgeTxInfo = (toChain) => ({
	type: "SwapAndBridge",
	fromToken: tokenInfo({
		symbol: "USDC",
		decimals: 6
	}),
	recipient: addressInfo(),
	explorerUrl: null,
	status: "AWAITING_EXECUTION",
	substatus: "AWAITING_EXECUTION",
	fees: null,
	fromAmount: "5000000",
	toChain,
	toToken: null,
	toAmount: null
});
export const stakingDepositTxInfo = (numValidators) => ({
	type: "NativeStakingDeposit",
	value: (32n * BigInt(numValidators) * 10n ** 18n).toString(),
	numValidators,
	tokenInfo: tokenInfo({
		symbol: "ETH",
		decimals: 18
	})
});
export const stakingExitTxInfo = (numValidators) => ({
	type: "NativeStakingValidatorsExit",
	value: "0",
	numValidators,
	tokenInfo: tokenInfo({
		symbol: "ETH",
		decimals: 18
	}),
	validators: []
});
export const stakingWithdrawTxInfo = () => ({
	type: "NativeStakingWithdraw",
	value: ONE_ETH,
	tokenInfo: tokenInfo({
		symbol: "ETH",
		decimals: 18
	}),
	validators: []
});
const vaultFields = (vaultName) => ({
	value: "2500000",
	tokenInfo: tokenInfo({
		symbol: "USDC",
		decimals: 6
	}),
	vaultInfo: {
		address: randomAddress(),
		name: vaultName,
		description: "",
		logoUri: faker.image.url()
	}
});
export const vaultDepositTxInfo = (vaultName) => ({
	type: "VaultDeposit",
	...vaultFields(vaultName)
});
export const vaultRedeemTxInfo = (vaultName) => ({
	type: "VaultRedeem",
	...vaultFields(vaultName)
});
export const queuedTx = (txInfo, overrides = {}) => multisigTransactionBuilder().with({
	txInfo,
	...overrides
}).build();
export const txAtNonce = (nonce, overrides = {}) => multisigTransactionBuilder().with({
	executionInfo: multisigExecutionInfoBuilder().with({ nonce }).build(),
	...overrides
}).build();
export const drawerSource = (tx, overrides = {}) => ({
	tx,
	detailsLoading: false,
	safeAddress: randomAddress(),
	chainId: "1",
	chains: [],
	...overrides
});
export const queueTxEntry = (tx, overrides = {}) => ({
	kind: "transaction",
	key: faker.string.uuid(),
	scopeKey: "scope",
	safeAddress: randomAddress(),
	chainId: "1",
	item: {
		type: "TRANSACTION",
		transaction: tx,
		conflictType: "None",
		note: null
	},
	status: "waiting",
	canReject: true,
	...overrides
});
