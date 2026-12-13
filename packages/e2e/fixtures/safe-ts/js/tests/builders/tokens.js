import { faker } from "../../stubs/@faker-js__faker.js";
import { checksumAddress } from "../../@safe-global/utils/utils/addresses.js";
import { Builder } from "../Builder.js";
export const erc20TokenMetadataBuilder = () => {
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
		trusted: true,
		type: "ERC20"
	});
};
export const nativeTokenMetadataBuilder = () => {
	return Builder.new().with({
		address: checksumAddress(faker.finance.ethereumAddress()),
		decimals: 18,
		logoUri: faker.image.url(),
		name: "Ether",
		symbol: "ETH",
		trusted: true,
		type: "NATIVE_TOKEN"
	});
};
export const erc721TokenMetadataBuilder = () => {
	return Builder.new().with({
		address: checksumAddress(faker.finance.ethereumAddress()),
		decimals: 0,
		logoUri: faker.image.url(),
		name: faker.commerce.productName(),
		symbol: faker.finance.currencyCode(),
		trusted: false,
		type: "ERC721"
	});
};
