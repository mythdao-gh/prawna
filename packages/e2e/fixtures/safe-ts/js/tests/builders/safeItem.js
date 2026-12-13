import { Builder } from "../Builder.js";
import { checksumAddress } from "../../@safe-global/utils/utils/addresses.js";
import { faker } from "../../stubs/@faker-js__faker.js";
export function safeItemBuilder() {
	const chainId = faker.helpers.arrayElement([
		"1",
		"11155111",
		"100",
		"10",
		"137"
	]);
	return Builder.new().with({
		chainId,
		address: checksumAddress(faker.finance.ethereumAddress()),
		isReadOnly: faker.datatype.boolean(),
		isPinned: faker.datatype.boolean(),
		lastVisited: faker.number.int(),
		name: faker.string.alphanumeric()
	});
}
