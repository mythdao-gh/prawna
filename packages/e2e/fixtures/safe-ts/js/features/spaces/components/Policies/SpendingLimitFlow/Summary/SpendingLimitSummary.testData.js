import { faker } from "../../../../../../stubs/@faker-js__faker.js";
import { checksumAddress } from "../../../../../../@safe-global/utils/utils/addresses.js";
import { Builder } from "../../../../../../tests/Builder.js";
import { buildSafeAccountId } from "../../SafeAccountSelector/utils.js";
// Test-only data factories.
const fakeAddress = () => checksumAddress(faker.finance.ethereumAddress());
const PRODUCTION_PERIODS = [
	"0",
	"1440",
	"10080",
	"43200"
];
export const limitSummaryTokenBuilder = () => Builder.new().with({
	address: fakeAddress(),
	symbol: faker.finance.currencyCode(),
	decimals: 18,
	logoUri: faker.image.url()
});
export const limitSummaryBuilder = () => Builder.new().with({
	token: limitSummaryTokenBuilder().build(),
	amount: faker.number.float({
		min: 1e-4,
		max: 1e3,
		fractionDigits: 4
	}).toString(),
	resetTimeMin: faker.helpers.arrayElement(PRODUCTION_PERIODS)
});
export const spenderSummaryBuilder = () => Builder.new().with({
	address: fakeAddress(),
	name: faker.person.firstName(),
	limits: [limitSummaryBuilder().build()]
});
export const safeAccountOptionBuilder = () => {
	const chainId = "1";
	const address = fakeAddress();
	return Builder.new().with({
		id: buildSafeAccountId(chainId, address),
		chainId,
		address,
		name: faker.company.name(),
		threshold: 3,
		owners: 5,
		eligibility: "signer",
		chain: {
			chainId,
			chainName: "Ethereum",
			chainLogoUri: null,
			shortName: "eth"
		},
		fiatTotal: faker.finance.amount({
			min: 0,
			max: 1e6,
			dec: 2
		})
	});
};
export const spendingLimitSummaryBuilder = () => Builder.new().with({
	safe: safeAccountOptionBuilder().build(),
	spenders: [spenderSummaryBuilder().build()]
});
