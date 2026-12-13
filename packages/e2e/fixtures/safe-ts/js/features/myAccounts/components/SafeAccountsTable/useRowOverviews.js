import { useEffect, useMemo, useRef } from "../../../../stubs/react.js";
import { skipToken } from "../../../../stubs/@reduxjs__toolkit__query.js";
import { useGetMultipleSafeOverviewsQuery } from "../../../../store/api/gateway/index.js";
import { selectUndeployedSafes } from "../../../counterfactual/public/store/undeployedSafesSlice.js";
import { selectCurrency } from "../../../../store/settingsSlice.js";
import { useAppSelector } from "../../../../store/index.js";
import useWallet from "../../../../hooks/wallets/useWallet.js";
import useOnceVisible from "../../../../hooks/useOnceVisible.js";
/**
* Fetches a row's Safe overview(s) only once the row scrolls into view, reporting the result via
* `onLoaded`. Undeployed safes are skipped (no overview). Returns the ref to attach to the row.
*/
export function useRowOverviews(safes, enabled, onLoaded) {
	const ref = useRef(null);
	const isVisible = useOnceVisible(ref);
	const currency = useAppSelector(selectCurrency);
	const undeployedSafes = useAppSelector(selectUndeployedSafes);
	const { address: walletAddress } = useWallet() || {};
	const deployedSafes = useMemo(() => safes.filter((safe) => !undeployedSafes[safe.chainId]?.[safe.address]), [safes, undeployedSafes]);
	const active = enabled && isVisible && deployedSafes.length > 0;
	const { data } = useGetMultipleSafeOverviewsQuery(active ? {
		currency,
		walletAddress,
		safes: deployedSafes
	} : skipToken);
	// Reporting keys off `data` alone (via a ref for the callback), so a genuine load/refetch fires it
	// exactly once no matter how `onLoaded` is passed — the correctness can't be broken by a caller.
	const onLoadedRef = useRef(onLoaded);
	onLoadedRef.current = onLoaded;
	useEffect(() => {
		if (data && data.length > 0) onLoadedRef.current(data);
	}, [data]);
	return ref;
}
