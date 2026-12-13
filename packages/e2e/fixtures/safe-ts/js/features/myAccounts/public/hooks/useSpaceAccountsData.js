import { useMemo } from "../../../../stubs/react.js";
import { skipToken } from "../../../../stubs/@reduxjs__toolkit__query.js";
import { useGetMultipleSafeOverviewsQuery } from "../../../../store/api/gateway/index.js";
import { useAppSelector } from "../../../../store/index.js";
import { selectCurrency } from "../../../../store/settingsSlice.js";
import useWallet from "../../../../hooks/wallets/useWallet.js";
import { flattenSafeItems } from "../../../../hooks/safes/useAllSafesGrouped.js";
import { getRtkQueryErrorMessage } from "../../../../utils/rtkQuery.js";
/**
* Overview loading/error state for a space's Safe accounts. The account rows themselves are rendered
* by `SafeAccountsTable` (which fetches its own overviews); this hook exists only to drive the
* surrounding aggregate-balance and setup widgets, which need to know when the overviews resolve.
*/
const useSpaceAccountsData = (safes) => {
	const currency = useAppSelector(selectCurrency);
	const wallet = useWallet();
	const flatSafes = useMemo(() => flattenSafeItems(safes), [safes]);
	const { isFetching, error, refetch } = useGetMultipleSafeOverviewsQuery(flatSafes.length > 0 ? {
		safes: flatSafes,
		currency,
		walletAddress: wallet?.address
	} : skipToken);
	return {
		isLoading: isFetching,
		error: error ? getRtkQueryErrorMessage(error) : undefined,
		refetch
	};
};
export default useSpaceAccountsData;
