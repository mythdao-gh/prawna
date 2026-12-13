import { useEffect, useRef, useState } from "../../../../stubs/react.js";
import { useRouter } from "../../../../stubs/next.js";
import { AppRoutes } from "../../../../config/routes.js";
import { parseSpaceReturnUrl } from "../../../../utils/nextUrl.js";
import { useAppSelector } from "../../../../store/index.js";
import { isAuthenticated, selectIsOidcLoginPending } from "../../../../store/authSlice.js";
export const useSignInRedirect = ({ spacesAmount, inviteAmount, isSpacesLoading, error, singleSpaceId, requestedSpaceId }) => {
	const [hasSignedIn, setHasSignedIn] = useState(false);
	const router = useRouter();
	const [redirectLoading, setRedirectLoading] = useState(false);
	const isUserSignedIn = useAppSelector(isAuthenticated);
	const isOidcLoginPending = useAppSelector(selectIsOidcLoginPending);
	const wasOidcLoginPending = useRef(false);
	// Treat OIDC sign-in completion (pending → done) the same as wallet sign-in
	useEffect(() => {
		if (isOidcLoginPending) {
			wasOidcLoginPending.current = true;
		} else if (wasOidcLoginPending.current && isUserSignedIn) {
			wasOidcLoginPending.current = false;
			setHasSignedIn(true);
		}
	}, [isOidcLoginPending, isUserSignedIn]);
	useEffect(() => {
		// A new user (no active spaces) is no longer pushed into the create-workspace
		// flow — they stay on the Workspaces tab and see the "Create your first
		// workspace" card. Any spaces-query error keeps them there too.
		if (error) return;
		if (hasSignedIn && isUserSignedIn && !isSpacesLoading && spacesAmount > 0) {
			if (requestedSpaceId) {
				setRedirectLoading(true);
				const returnUrl = parseSpaceReturnUrl(router.query.next, requestedSpaceId);
				router.push(returnUrl ?? {
					pathname: AppRoutes.spaces.index,
					query: { spaceId: requestedSpaceId }
				});
				return;
			}
			// If the user has exactly one space, jump straight to it. Falling back to
			// the workspace list (i.e. leaving the user on /welcome/spaces) is
			// intentional only when there are multiple to choose between, or when
			// there are pending invites the user should see.
			if (singleSpaceId && inviteAmount === 0) {
				setRedirectLoading(true);
				router.push({
					pathname: AppRoutes.spaces.index,
					query: { spaceId: singleSpaceId }
				});
			}
		}
	}, [
		hasSignedIn,
		isSpacesLoading,
		spacesAmount,
		inviteAmount,
		isUserSignedIn,
		error,
		singleSpaceId,
		requestedSpaceId,
		router
	]);
	return {
		setHasSignedIn,
		redirectLoading
	};
};
