import { createContext } from "../../../../stubs/react.js";
export const SafeTxContext = createContext({
	setSafeTx: () => {},
	setSafeMessage: () => {},
	setSafeMessageHash: () => {},
	setSafeTxError: () => {},
	setNonce: () => {},
	setNonceNeeded: () => {},
	setSafeTxGas: () => {},
	setTxOrigin: () => {},
	isReadOnly: false,
	setFeeGasToken: () => {}
});
