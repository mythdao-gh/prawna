import { useCallback, useEffect } from "../../../../../stubs/react.js";
import { useRouter } from "../../../../../stubs/next.js";
import { AppRoutes } from "../../../../../config/routes.js";
import { sanitizeNextUrl } from "../../../../../utils/nextUrl.js";
const useOnboardingNavigation = () => {
	const router = useRouter();
	const spaceId = router.query.spaceId;
	const next = sanitizeNextUrl(router.query.next) ?? undefined;
	useEffect(() => {
		if (router.isReady && !spaceId) {
			router.replace({ pathname: AppRoutes.welcome.createSpace });
		}
	}, [router, spaceId]);
	const handleBack = useCallback(() => {
		router.push({
			pathname: AppRoutes.welcome.createSpace,
			query: {
				spaceId,
				...next ? { next } : {}
			}
		});
	}, [
		router,
		spaceId,
		next
	]);
	const handleSkip = useCallback(() => {
		router.push({
			pathname: AppRoutes.welcome.inviteMembers,
			query: {
				spaceId,
				...next ? { next } : {}
			}
		});
	}, [
		router,
		spaceId,
		next
	]);
	const redirectToNextStep = useCallback(() => {
		router.push({
			pathname: AppRoutes.welcome.inviteMembers,
			query: {
				spaceId,
				...next ? { next } : {}
			}
		});
	}, [
		router,
		spaceId,
		next
	]);
	return {
		spaceId,
		handleBack,
		handleSkip,
		redirectToNextStep
	};
};
export default useOnboardingNavigation;
