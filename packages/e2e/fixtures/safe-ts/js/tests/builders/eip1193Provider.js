import { Builder } from "../Builder.js";
export const eip1193ProviderBuilder = () => Builder.new().with({
	disconnect: jest.fn(),
	on: jest.fn(),
	removeListener: jest.fn(),
	request: jest.fn()
});
