import useSafeInfo from "./useSafeInfo.js";
import useChainId from "./useChainId.js";
import { useSafeAddressFromUrl } from "./useSafeAddressFromUrl.js";
/**
* Returns the effective chainId and safeAddress for data fetching.
* Uses URL-derived values as immediate fallback before safe info arrives from Redux,
* enabling parallel API requests on initial page load without waiting for safe info.
*/
const useEffectiveSafeParams = () => {
	const { safe, safeAddress } = useSafeInfo();
	const safeAddressFromUrl = useSafeAddressFromUrl();
	const chainId = useChainId();
	return {
		effectiveAddress: safeAddress || safeAddressFromUrl,
		effectiveChainId: safe.chainId || chainId
	};
};
export default useEffectiveSafeParams;
