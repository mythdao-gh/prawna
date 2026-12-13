import { faker } from "../../stubs/@faker-js__faker.js";
import { checksumAddress } from "../../@safe-global/utils/utils/addresses.js";
import { Builder } from "../Builder.js";
import { addressExBuilder } from "./safe.js";
export const portfolioSnapshotBuilder = () => {
	const fiatTotal = faker.finance.amount();
	return Builder.new().with({
		fiatTotal,
		fiatTotalByChain: { [faker.string.numeric(3)]: fiatTotal },
		fiatTotalByType: { wallet: fiatTotal },
		updatedAt: faker.date.recent().toISOString(),
		expiresAt: faker.date.soon({ days: 1 }).toISOString()
	});
};
export const portfolioSummaryBuilder = () => Builder.new().with({
	chainId: faker.string.numeric({ length: {
		min: 1,
		max: 6
	} }),
	address: checksumAddress(faker.finance.ethereumAddress()),
	fiatTotal: faker.finance.amount(),
	source: "zerion",
	snapshot: null
});
export const safeOverviewBuilder = () => Builder.new().with({
	address: addressExBuilder().build(),
	chainId: faker.string.numeric({ length: {
		min: 1,
		max: 6
	} }),
	threshold: faker.number.int({
		min: 1,
		max: 5
	}),
	owners: [addressExBuilder().build()],
	fiatTotal: faker.finance.amount(),
	queued: faker.number.int({ max: 10 }),
	awaitingConfirmation: null
});
