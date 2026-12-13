import { faker } from "../stubs/@faker-js__faker.js";
import { checksumAddress } from "../@safe-global/utils/utils/addresses.js";
import { Builder } from "../tests/Builder.js";
export const tokenOptionBuilder = () => {
	return Builder.new().with({
		address: checksumAddress(faker.finance.ethereumAddress()),
		symbol: faker.finance.currencyCode(),
		name: faker.finance.currencyName(),
		decimals: 18,
		logoUri: faker.image.url(),
		group: "popular"
	});
};
