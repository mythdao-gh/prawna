import { useCallback } from "../../../../../stubs/react.js";
import { useRouter } from "../../../../../stubs/next.js";
import { useSpacesGetV1Query } from "../../../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { useAppSelector } from "../../../../../store/index.js";
import { isAuthenticated } from "../../../../../store/authSlice.js";
import { AppRoutes } from "../../../../../config/routes.js";
import useLogout from "../../../../../hooks/useLogout.js";
import { trackEvent } from "../../../../../services/analytics/index.js";
import { SPACE_EVENTS } from "../../../../../services/analytics/events/spaces.js";
/**
* Resolves what "Back"/logo should do on the first onboarding step.
*
* A signed-in user with zero spaces is forced into /welcome/create-space by
* useSignInRedirect, so navigating back to /welcome/spaces just bounces them
* here again — a dead-end loop. In that case we log out instead (which lands on
* the signed-out /welcome/spaces login screen). When the user is editing an
* existing space or already has spaces, Back navigates normally.
*/
const useOnboardingExit = (isEditMode) => {
	const router = useRouter();
	const { logout } = useLogout();
	const isUserSignedIn = useAppSelector(isAuthenticated);
	const { currentData: spaces } = useSpacesGetV1Query(undefined, { skip: !isUserSignedIn });
	const hasNoSpaces = isUserSignedIn && !isEditMode && (spaces?.length ?? 0) === 0;
	const onExit = useCallback(() => {
		if (hasNoSpaces) {
			trackEvent(SPACE_EVENTS.AUTH_LOGGED_OUT, { timestamp: new Date().toISOString() });
			logout();
			return;
		}
		router.push(AppRoutes.welcome.spaces);
	}, [
		hasNoSpaces,
		logout,
		router
	]);
	return {
		onExit,
		hasNoSpaces
	};
};
export default useOnboardingExit;
