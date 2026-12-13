import { faker } from "../../stubs/@faker-js__faker.js";
import { Builder } from "../Builder.js";
import { generateRandomArray } from "./utils.js";
import { FEATURES } from "../../@safe-global/utils/utils/chains.js";
const rpcUriBuilder = () => {
	return Builder.new().with({
		authentication: "NO_AUTHENTICATION",
		value: faker.internet.url({ appendSlash: false })
	});
};
const blockExplorerUriTemplateBuilder = () => {
	return Builder.new().with({
		address: faker.internet.url({ appendSlash: false }),
		txHash: faker.internet.url({ appendSlash: false }),
		api: faker.internet.url({ appendSlash: false })
	});
};
const nativeCurrencyBuilder = () => {
	return Builder.new().with({
		name: faker.finance.currencyName(),
		symbol: faker.finance.currencySymbol(),
		decimals: 18,
		logoUri: faker.internet.url({ appendSlash: false })
	});
};
const themeBuilder = () => {
	return Builder.new().with({
		textColor: faker.color.rgb(),
		backgroundColor: faker.color.rgb()
	});
};
const gasPriceFixedBuilder = () => {
	return Builder.new().with({
		type: "fixed",
		weiValue: faker.string.numeric()
	});
};
const gasPriceFixedEIP1559Builder = () => {
	return Builder.new().with({
		type: "fixed1559",
		maxFeePerGas: faker.string.numeric(),
		maxPriorityFeePerGas: faker.string.numeric()
	});
};
const gasPriceOracleBuilder = () => {
	return Builder.new().with({
		type: "oracle",
		uri: faker.internet.url({ appendSlash: false }),
		gasParameter: faker.word.sample(),
		gweiFactor: faker.string.numeric()
	});
};
const getRandomGasPriceBuilder = () => {
	const gasPriceBuilders = [
		gasPriceFixedBuilder(),
		gasPriceFixedEIP1559Builder(),
		gasPriceOracleBuilder()
	];
	const randomIndex = Math.floor(Math.random() * gasPriceBuilders.length);
	return gasPriceBuilders[randomIndex];
};
export const chainBuilder = () => {
	return Builder.new().with({
		chainId: faker.string.numeric(),
		chainName: faker.word.sample(),
		description: faker.word.words(),
		l2: faker.datatype.boolean(),
		shortName: faker.word.sample(),
		rpcUri: rpcUriBuilder().build(),
		safeAppsRpcUri: rpcUriBuilder().build(),
		publicRpcUri: rpcUriBuilder().build(),
		blockExplorerUriTemplate: blockExplorerUriTemplateBuilder().build(),
		nativeCurrency: nativeCurrencyBuilder().build(),
		transactionService: faker.internet.url({ appendSlash: false }),
		theme: themeBuilder().build(),
		gasPrice: generateRandomArray(() => getRandomGasPriceBuilder().build(), {
			min: 1,
			max: 4
		}),
		ensRegistryAddress: faker.finance.ethereumAddress(),
		disabledWallets: generateRandomArray(() => faker.word.sample(), {
			min: 1,
			max: 10
		}),
		features: generateRandomArray(() => faker.helpers.enumValue(FEATURES), {
			min: 1,
			max: 10
		}),
		recommendedMasterCopyVersion: faker.system.semver()
	});
};
export const gasPaymentRelayer = (options, overrides) => ({
	type: null,
	safeCreationSponsored: false,
	safeTransactionSponsored: false,
	enableTenderlySimulationBeforeRelay: false,
	...overrides,
	gasPaymentOptions: options
});
