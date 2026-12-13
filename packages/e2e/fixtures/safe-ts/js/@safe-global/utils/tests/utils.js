import { faker } from "../../../stubs/@faker-js__faker.js";
export const generateRandomArray = (generator, options) => {
	return Array.from({ length: faker.number.int(options) }, generator);
};
