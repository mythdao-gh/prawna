import { useEffect, useRef, useState } from "../../../../stubs/react.js";
import { isSwapOrderTxInfo } from "../../../../utils/transaction-guards.js";
// https://developer.mozilla.org/en-US/docs/Web/API/Window/setTimeout#maximum_delay_value
const MAX_TIMEOUT = 0x7fffffff;
function getExpiryDelay(expiryUnixTimestampSec) {
	const currentTimeMs = Date.now();
	const expiryTimeMs = expiryUnixTimestampSec * 1e3;
	const timeUntilExpiry = expiryTimeMs - currentTimeMs;
	if (timeUntilExpiry <= 0) {
		return 0;
	}
	return Math.min(timeUntilExpiry, MAX_TIMEOUT);
}
/**
* Checks whether a swap has expired and if it hasn't it sets a timeout
* for the exact moment it will expire
* @param txInfo
*/
const useIsExpiredSwap = (txInfo) => {
	const [isExpired, setIsExpired] = useState(false);
	const timerRef = useRef(null);
	useEffect(() => {
		if (!isSwapOrderTxInfo(txInfo)) return;
		// A fulfilled order can no longer expire. Cancelled orders are NOT exempt:
		// they can still sit in the queue, where isExpired blocks stale actions.
		if (txInfo.status === "fulfilled") {
			setIsExpired(false);
			return;
		}
		const delay = getExpiryDelay(txInfo.validUntil);
		if (delay === 0) {
			setIsExpired(true);
		} else {
			// Set a timeout for the exact moment it will expire
			timerRef.current = setTimeout(() => {
				setIsExpired(true);
			}, delay);
		}
		return () => {
			if (timerRef.current) {
				clearTimeout(timerRef.current);
			}
		};
	}, [txInfo]);
	return isExpired;
};
export default useIsExpiredSwap;
