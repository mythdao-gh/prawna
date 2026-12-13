import { useOwnersGetAllSafesByOwnerV2Query } from "../../@safe-global/store/gateway/AUTO_GENERATED/owners.js";
import { asError } from "../../@safe-global/utils/services/exceptions/utils.js";
const useAllOwnedSafes = (address) => {
	const { currentData, error, isLoading } = useOwnersGetAllSafesByOwnerV2Query({ ownerAddress: address }, { skip: address === "" });
	return [
		address ? currentData : undefined,
		asError(error),
		isLoading
	];
};
export default useAllOwnedSafes;
