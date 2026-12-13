import { AppRoutes } from "../../config/routes.js";
import { useCallback } from "../../stubs/react.js";
import { useIsSpaceRoute } from "../useIsSpaceRoute.js";
import { useSafeWorkspacePicker } from "../useSafeWorkspacePicker.js";
import { useUrlSpaceId, withSpaceId } from "../useUrlSpaceId.js";
/**
* Navigate to the dashboard when selecting a safe on the welcome page,
* navigate to the history when selecting a safe on a single tx page,
* otherwise keep the current route
*/
export const useGetHref = (router) => {
	const isSpacePage = useIsSpaceRoute();
	const isWelcomePage = router.pathname === AppRoutes.welcome.accounts;
	const isSingleTxPage = router.pathname === AppRoutes.transactions.tx;
	const spaceId = useUrlSpaceId();
	const pickWorkspace = useSafeWorkspacePicker(isWelcomePage);
	return useCallback((chain, address) => {
		const safe = `${chain.shortName}:${address}`;
		const pathname = isWelcomePage || isSpacePage ? AppRoutes.home : isSingleTxPage ? AppRoutes.transactions.history : router.pathname;
		// A Workspace page keeps only its Workspace; a Safe page keeps its whole query, spaceId included
		if (isSpacePage) return {
			pathname,
			query: withSpaceId({ safe }, spaceId)
		};
		if (!isWelcomePage) return {
			pathname,
			query: {
				...router.query,
				safe
			}
		};
		// My accounts opens the Safe in its Workspace when no choice is needed; the Safe page asks otherwise
		const pick = pickWorkspace(chain.chainId, address);
		return {
			pathname,
			query: withSpaceId({
				...router.query,
				safe
			}, pick?.kind === "one" ? pick.spaceId : null)
		};
	}, [
		isSingleTxPage,
		isWelcomePage,
		isSpacePage,
		spaceId,
		router.pathname,
		router.query,
		pickWorkspace
	]);
};
