import { faker } from "../../stubs/@faker-js__faker.js";
import { checksumAddress } from "../../@safe-global/utils/utils/addresses.js";
import { Builder } from "../Builder.js";
export const collectibleBuilder = () => {
	return Builder.new().with({
		address: checksumAddress(faker.finance.ethereumAddress()),
		tokenName: faker.word.words(2),
		tokenSymbol: faker.string.alpha({
			length: {
				min: 3,
				max: 5
			},
			casing: "upper"
		}),
		logoUri: faker.image.url(),
		id: faker.string.numeric({ length: {
			min: 1,
			max: 5
		} }),
		uri: faker.internet.url(),
		name: faker.word.words(3),
		description: faker.lorem.sentence(),
		imageUri: faker.image.url(),
		metadata: null
	});
};
