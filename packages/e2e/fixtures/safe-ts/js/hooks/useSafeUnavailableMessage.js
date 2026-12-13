import { useSafesGetSafeV1Query } from "../@safe-global/store/gateway/AUTO_GENERATED/safes.js";
import { getSafeUnavailableMessage } from "../utils/rtkQuery.js";
import useChainId from "./useChainId.js";
import { useSafeAddressFromUrl } from "./useSafeAddressFromUrl.js";
/**
* Copy for a blocked Safe (`451 Unavailable for legal reasons`), or `undefined` for any other
* outcome. Reads the same cache entry as `useLoadSafeInfo`, so it issues no request of its own.
*/
const useSafeUnavailableMessage = () => {
	const chainId = useChainId();
	const address = useSafeAddressFromUrl();
	const { unavailableMessage } = useSafesGetSafeV1Query({
		chainId: chainId || "",
		safeAddress: address || ""
	}, {
		skip: !chainId || !address,
		selectFromResult: ({ error }) => ({ unavailableMessage: getSafeUnavailableMessage(error) })
	});
	return unavailableMessage;
};
export default useSafeUnavailableMessage;
