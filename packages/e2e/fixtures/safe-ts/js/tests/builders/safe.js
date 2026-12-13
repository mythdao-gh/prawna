import { ImplementationVersionState } from "../../@safe-global/store/gateway/types.js";
import { faker } from "../../stubs/@faker-js__faker.js";
import { Builder } from "../Builder.js";
import { generateRandomArray } from "./utils.js";
import { checksumAddress } from "../../@safe-global/utils/utils/addresses.js";
const MAX_OWNERS_LENGTH = 10;
export function addressExBuilder() {
	return Builder.new().with({
		value: checksumAddress(faker.finance.ethereumAddress()),
		name: faker.word.words(),
		logoUri: faker.image.url()
	});
}
export function safeInfoBuilder() {
	const chainId = faker.helpers.arrayElement([
		"1",
		"11155111",
		"100",
		"10",
		"137"
	]);
	return Builder.new().with({
		address: addressExBuilder().build(),
		chainId,
		nonce: faker.number.int(),
		threshold: faker.number.int(),
		owners: generateRandomArray(() => addressExBuilder().build(), {
			min: 1,
			max: MAX_OWNERS_LENGTH
		}),
		implementation: undefined,
		implementationVersionState: ImplementationVersionState.UP_TO_DATE,
		modules: [],
		guard: null,
		fallbackHandler: addressExBuilder().build(),
		version: "1.4.1",
		collectiblesTag: faker.string.numeric(),
		txQueuedTag: faker.string.numeric(),
		txHistoryTag: faker.string.numeric(),
		messagesTag: faker.string.numeric()
	});
}
export function extendedSafeInfoBuilder() {
	return Builder.new().with({
		...safeInfoBuilder().build(),
		deployed: true
	});
}
