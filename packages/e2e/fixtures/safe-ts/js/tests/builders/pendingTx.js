import { PendingStatus } from "../../store/pendingTxsSlice.js";
import { Builder } from "../Builder.js";
import { faker } from "../../stubs/@faker-js__faker.js";
export function pendingTxBuilder() {
	return Builder.new().with({
		chainId: faker.string.numeric(),
		safeAddress: faker.finance.ethereumAddress(),
		nonce: faker.number.int(),
		groupKey: faker.string.hexadecimal(),
		status: faker.helpers.enumValue(PendingStatus)
	});
}
