import { skipToken } from "../../../../../../stubs/@reduxjs__toolkit__query.js";
import { useSafesGetNoncesV1Query } from "../../../../../../@safe-global/store/gateway/AUTO_GENERATED/safes.js";
import { POLLING_INTERVAL } from "../../../../../../config/constants.js";
/** Whether lower-nonce transactions must execute first; only asked once `isExecutable`. */
export const useIsBehindLowerNonce = ({ safe, nonce }, isExecutable) => {
	// Another signer can execute the transactions ahead of it from any tab.
	const { currentData, isError } = useSafesGetNoncesV1Query(isExecutable ? {
		chainId: safe.chainId,
		safeAddress: safe.address
	} : skipToken, {
		pollingInterval: POLLING_INTERVAL,
		skipPollingIfUnfocused: true,
		refetchOnMountOrArgChange: true
	});
	if (!isExecutable) return false;
	if (currentData) return nonce > currentData.currentNonce;
	return isError ? "failed" : "loading";
};
