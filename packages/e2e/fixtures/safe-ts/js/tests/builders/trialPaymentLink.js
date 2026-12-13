import { faker } from "../../stubs/@faker-js__faker.js";
import { Builder } from "../Builder.js";
/** A monthly trial payment link as `GET /v1/billing/trial-plans` returns it. */
export function trialPaymentLinkBuilder({ planName = faker.commerce.productName(), seats = faker.number.int({
	min: 1,
	max: 50
}), trialPeriodDays = faker.number.int({
	min: 7,
	max: 60
}) } = {}) {
	return Builder.new().with({
		id: `plink_${faker.string.alphanumeric(14)}`,
		active: true,
		metadata: {
			planName,
			FEATURE_SAFE_SEATS: String(seats),
			planSubtitle: faker.lorem.sentence()
		},
		lineItems: [{ price: {
			id: `price_${faker.string.alphanumeric(14)}`,
			unitAmount: faker.number.int({
				min: 1e3,
				max: 2e5
			}),
			currency: "eur",
			recurring: { interval: "month" }
		} }],
		trialPeriodDays
	});
}
