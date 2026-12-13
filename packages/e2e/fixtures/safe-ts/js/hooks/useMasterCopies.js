import useChainId from "./useChainId.js";
import { useMemo } from "../stubs/react.js";
import { useChainsGetMasterCopiesV1Query } from "../@safe-global/store/gateway/AUTO_GENERATED/chains.js";
import { asError } from "../@safe-global/utils/services/exceptions/utils.js";
import { transformMasterCopies } from "../services/contracts/masterCopies.js";
export const useMasterCopies = () => {
	const chainId = useChainId();
	const { data, isLoading, error } = useChainsGetMasterCopiesV1Query({ chainId });
	const transformedData = useMemo(() => data ? transformMasterCopies(data) : undefined, [data]);
	const processedError = useMemo(() => {
		if (!error) return undefined;
		return asError(error);
	}, [error]);
	return [
		transformedData,
		processedError,
		isLoading
	];
};
