import { faker } from "../../stubs/@faker-js__faker.js";
import { checksumAddress } from "../../@safe-global/utils/utils/addresses.js";
import { Builder } from "../Builder.js";
export const nativeTokenBuilder = () => {
	return Builder.new().with({
		address: checksumAddress(faker.finance.ethereumAddress()),
		decimals: 18,
		logoUri: faker.image.url(),
		name: "Ether",
		symbol: "ETH",
		type: "NATIVE_TOKEN"
	});
};
export const erc20TokenBuilder = () => {
	return Builder.new().with({
		address: checksumAddress(faker.finance.ethereumAddress()),
		decimals: faker.helpers.arrayElement([
			6,
			8,
			18
		]),
		logoUri: faker.image.url(),
		name: faker.finance.currencyName(),
		symbol: faker.finance.currencyCode(),
		type: "ERC20"
	});
};
export const tokenInfoBuilder = () => erc20TokenBuilder();
export const balanceBuilder = () => {
	return Builder.new().with({
		balance: faker.number.bigInt({
			min: 1n,
			max: 10n ** 20n
		}).toString(),
		fiatBalance: faker.finance.amount(),
		fiatConversion: faker.finance.amount(),
		tokenInfo: erc20TokenBuilder().build()
	});
};
export const balancesBuilder = () => {
	return Builder.new().with({
		fiatTotal: faker.finance.amount(),
		items: [balanceBuilder().build()]
	});
};
