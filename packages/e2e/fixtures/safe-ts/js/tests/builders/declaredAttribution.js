import { faker } from "../../stubs/@faker-js__faker.js";
import { Builder } from "../Builder.js";
export const declaredAttributionBuilder = () => Builder.new().with({
	channel: "SAFE_APP",
	appName: faker.company.name(),
	appUrl: faker.internet.url({ appendSlash: false }),
	appId: faker.number.int({
		min: 1,
		max: 1e4
	})
});
