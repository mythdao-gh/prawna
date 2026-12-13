import { Builder } from "../Builder.js";
export const hypernativeAuthStatusBuilder = () => Builder.new().with({
	isAuthenticated: false,
	isTokenExpired: false,
	isSessionRejected: false,
	initiateLogin: jest.fn(),
	logout: jest.fn()
});
