import { useMemo } from "../../../stubs/react.js";
import { getAddress, isAddress } from "../../../stubs/ethers.js";
import { useTokensGetTokenV1Query } from "../../../@safe-global/store/gateway/AUTO_GENERATED/tokens.js";
import { sameAddress } from "../../../@safe-global/utils/utils/addresses.js";
import useChainId from "../../../hooks/useChainId.js";
import { findTokenOption, toCustomTokenOption } from "../../../utils/tokenOptions.js";
/** Looks up a pasted token address on CGW. */
const useCustomTokenLookup = (query, options) => {
	const chainId = useChainId();
	const trimmed = query.trim();
	const address = isAddress(trimmed) && !findTokenOption(options, trimmed) ? getAddress(trimmed) : undefined;
	const { currentData, isFetching, isError, error, refetch } = useTokensGetTokenV1Query({
		chainId,
		address: address ?? ""
	}, { skip: !address });
	const token = address && currentData && sameAddress(currentData.address, address) ? currentData : undefined;
	const option = useMemo(() => token?.type === "ERC20" ? toCustomTokenOption(token) : undefined, [token]);
	const isNotFound = !!error && "status" in error && error.status === 404;
	return {
		address,
		option,
		isLoading: !!address && isFetching,
		isNotFound: !!address && !isFetching && isNotFound,
		isError: !!address && isError && !isNotFound,
		refetch
	};
};
export default useCustomTokenLookup;
