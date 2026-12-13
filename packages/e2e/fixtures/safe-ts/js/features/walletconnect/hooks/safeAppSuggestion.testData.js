import { Builder } from "../../../tests/Builder.js";
export const safeAppSuggestionBuilder = () => Builder.new().with({
	status: "off",
	safeApp: undefined,
	isShown: false,
	blocksAutoApprove: false,
	remember: false,
	setRemember: jest.fn(),
	rememberChoice: jest.fn()
});
