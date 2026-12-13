import { Builder } from "../Builder.js";
export const safeTxContextBuilder = () => Builder.new().with({
	setSafeTx: jest.fn(),
	setSafeMessage: jest.fn(),
	setSafeMessageHash: jest.fn(),
	setSafeTxError: jest.fn(),
	setNonce: jest.fn(),
	setNonceNeeded: jest.fn(),
	setSafeTxGas: jest.fn(),
	setTxOrigin: jest.fn(),
	isReadOnly: false,
	setFeeGasToken: jest.fn()
});
