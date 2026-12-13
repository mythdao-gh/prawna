import { ZERO_ADDRESS } from "./constants.js";
import { sameAddress } from "./addresses.js";
/**
* True when the SafeTx carries Pay from Safe fee fields that trigger `Safe.handlePayment()` on-chain —
* i.e. a real Safe-pays payment. Accepts both full `SafeTransaction['data']` and loose CGW
* history scalars; missing/zero values short-circuit to false.
*/
export const isPaidFromSafe = ({ gasPrice, baseGas, refundReceiver }) => {
	if (!gasPrice || !baseGas || !refundReceiver) return false;
	return BigInt(gasPrice) > 0n && BigInt(baseGas) > 0n && !sameAddress(refundReceiver, ZERO_ADDRESS);
};
