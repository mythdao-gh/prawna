import { useRouter } from "../../../../stubs/next.js";
import useSafeInfo from "../../../../hooks/useSafeInfo.js";
import { useAppDispatch } from "../../../../store/index.js";
import { useCallback, useEffect } from "../../../../stubs/react.js";
import { upsertVisitedSafe } from "../../../../store/visitedSafesSlice.js";
export const useVisitedSafes = () => {
	const router = useRouter();
	const { safe } = useSafeInfo();
	const dispatch = useAppDispatch();
	const handleRouteChange = useCallback(() => {
		const { query } = router;
		if (query.safe && safe.address.value) {
			const visitedSafe = {
				chainId: safe.chainId,
				address: safe.address.value,
				lastVisited: Date.now()
			};
			dispatch(upsertVisitedSafe(visitedSafe));
		}
	}, [
		router,
		safe.address.value,
		safe.chainId,
		dispatch
	]);
	useEffect(() => {
		if (router.query.safe) {
			handleRouteChange();
		}
	}, [handleRouteChange, router.query.safe]);
};
