import { faker } from "../../../../stubs/@faker-js__faker.js";
import { OperationType } from "../../../../stubs/@safe-global__types-kit.js";
faker.seed(1);
export const mockedDraftBatch = [{
	id: faker.string.alphanumeric(10),
	timestamp: 0x1920e8478a3,
	txData: {
		to: faker.finance.ethereumAddress(),
		value: faker.number.bigInt({
			min: 1000000000000n,
			max: 10000000000000n
		}).toString(),
		data: "0x",
		operation: OperationType.Call
	}
}, {
	id: faker.string.alphanumeric(10),
	timestamp: 0x1920e8478a4,
	txData: {
		to: faker.finance.ethereumAddress(),
		value: faker.number.bigInt({
			min: 1000000000000n,
			max: 10000000000000n
		}).toString(),
		data: "0x",
		operation: OperationType.Call
	}
}];
