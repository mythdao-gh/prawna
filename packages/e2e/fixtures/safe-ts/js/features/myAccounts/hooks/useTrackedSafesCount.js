import { AppRoutes } from "../../../config/routes.js";
import { OVERVIEW_EVENTS } from "../../../services/analytics/events/overview.js";
import { trackEvent } from "../../../services/analytics/index.js";
import { useRouter } from "../../../stubs/next.js";
import { useEffect, useMemo } from "../../../stubs/react.js";
import { isMultiChainSafeItem } from "../../../hooks/safes/isMultiChainSafeItem.js";
let isOwnedSafesTracked = false;
let isPinnedSafesTracked = false;
const useTrackSafesCount = (safes, wallet) => {
	const router = useRouter();
	const isLoginPage = router.pathname === AppRoutes.welcome.accounts;
	const ownedMultiChainSafes = useMemo(() => safes.allMultiChainSafes?.filter((account) => account.safes.some(({ isReadOnly }) => !isReadOnly)), [safes]);
	const ownedSafes = useMemo(() => [...ownedMultiChainSafes ?? [], ...safes.allSingleSafes?.filter(({ isReadOnly }) => !isReadOnly) ?? []], [safes, ownedMultiChainSafes]);
	// TODO: This is computed here and inside PinnedSafes now. Find a way to optimize it
	const pinnedSafes = useMemo(() => [...safes.allSingleSafes?.filter(({ isPinned }) => isPinned) ?? [], ...safes.allMultiChainSafes?.filter(({ isPinned }) => isPinned) ?? []], [safes]);
	// Reset tracking for new wallet
	useEffect(() => {
		isOwnedSafesTracked = false;
	}, [wallet?.address]);
	useEffect(() => {
		const totalSafesOwned = ownedSafes?.reduce((prev, current) => prev + (isMultiChainSafeItem(current) ? current.safes.length : 1), 0);
		if (wallet && !isOwnedSafesTracked && ownedSafes && ownedSafes.length > 0 && isLoginPage) {
			trackEvent({
				...OVERVIEW_EVENTS.TOTAL_SAFES_OWNED,
				label: totalSafesOwned
			});
			isOwnedSafesTracked = true;
		}
	}, [
		isLoginPage,
		ownedSafes,
		wallet
	]);
	useEffect(() => {
		const totalSafesPinned = pinnedSafes?.reduce((prev, current) => prev + (isMultiChainSafeItem(current) ? current.safes.length : 1), 0);
		if (!isPinnedSafesTracked && pinnedSafes && pinnedSafes.length > 0 && isLoginPage) {
			trackEvent({
				...OVERVIEW_EVENTS.TOTAL_SAFES_PINNED,
				label: totalSafesPinned
			});
			isPinnedSafesTracked = true;
		}
	}, [isLoginPage, pinnedSafes]);
};
export default useTrackSafesCount;
