import { useCallback, useEffect, useRef } from "../../../../stubs/react.js";
import { useRouter } from "../../../../stubs/next.js";
import { useSpaceSafesGetV1Query, useSpacesGetOneV1Query } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { useUsersGetWithWalletsV1Query } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/users.js";
import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
import { useAppDispatch, useAppSelector } from "../../../../store/index.js";
import { isAuthenticated, selectIsOidcLoginPending, selectIsSessionCheckPending, selectIsStoreHydrated } from "../../../../store/authSlice.js";
import { showNotification } from "../../../../store/notificationsSlice.js";
import useChainId from "../../../../hooks/useChainId.js";
import { useSafeAddressFromUrl } from "../../../../hooks/useSafeAddressFromUrl.js";
import { parseSpaceId, withSpaceId } from "../../../../hooks/useUrlSpaceId.js";
import { isUnauthorized } from "../../utils.js";
import { MemberStatus } from "./useSpaceMembers.js";
import { SPACE_REFRESH_OPTIONS } from "../../hooks/refreshOptions.js";
import { AppRoutes } from "../../../../config/routes.js";
/** The action for a signed-in user, from the membership and the Safes of the Workspace. */
const getMemberAction = (state) => {
	if (state.hasNoAccess) return "removeNotMember";
	if (state.membershipStatus === undefined) return "none";
	if (state.membershipStatus === MemberStatus.INVITED) return "none";
	if (state.membershipStatus !== MemberStatus.ACTIVE) return "removeNotMember";
	if (state.isSafeInSpace === undefined) return "none";
	return state.isSafeInSpace ? "none" : "remove";
};
/** What a Safe page does with the `spaceId` of its URL. A signed-out user keeps it and gets a sign-in prompt. */
export const getSafeWorkspaceAction = (state) => {
	if (!state.isSafeRoute || state.rawSpaceId === undefined) return "none";
	if (parseSpaceId(state.rawSpaceId) === null) return "remove";
	if (state.isSessionPending) return "none";
	if (!state.isSignedIn) return "signIn";
	return getMemberAction(state);
};
// Workspace and welcome pages also carry `safe` (e.g. for a modal), but they are not Safe pages
const isWorkspaceOrWelcomePage = (pathname) => pathname.startsWith(AppRoutes.spaces.index) || pathname.startsWith(AppRoutes.welcome.index);
/** True on a Safe page, once the router is ready. */
export const useIsSafeRoute = () => {
	const { query, isReady, pathname } = useRouter();
	return isReady && typeof query.safe === "string" && query.safe.length > 0 && !isWorkspaceOrWelcomePage(pathname);
};
/** True until the session is known, including during a sign-in. */
export const useIsWorkspaceSessionPending = () => {
	const isStoreHydrated = useAppSelector(selectIsStoreHydrated);
	const isSessionCheckPending = useAppSelector(selectIsSessionCheckPending);
	const isOidcLoginPending = useAppSelector(selectIsOidcLoginPending);
	return !isStoreHydrated || isSessionCheckPending || isOidcLoginPending;
};
const useSafeWorkspaceState = () => {
	const { query, isReady } = useRouter();
	const isSignedIn = useAppSelector(isAuthenticated);
	const isSessionPending = useIsWorkspaceSessionPending();
	const chainId = useChainId();
	const safeAddress = useSafeAddressFromUrl();
	const isSafeRoute = useIsSafeRoute();
	const spaceId = parseSpaceId(query.spaceId);
	const skip = !isSafeRoute || !isSignedIn || spaceId === null;
	const { currentData: user } = useUsersGetWithWalletsV1Query(undefined, { skip });
	const { currentData: space, error: spaceError } = useSpacesGetOneV1Query({ id: spaceId ?? "" }, {
		skip,
		...SPACE_REFRESH_OPTIONS
	});
	const { currentData: spaceSafes } = useSpaceSafesGetV1Query({ spaceId: spaceId ?? "" }, {
		skip,
		...SPACE_REFRESH_OPTIONS
	});
	const membershipStatus = space && user ? space.members.find((member) => member.user.id === user.id)?.status ?? null : undefined;
	// useChainId is '' until the chain of the URL resolves; deciding before then would remove a valid id
	const isSafeInSpace = spaceSafes && safeAddress && chainId ? (spaceSafes.safes[chainId] ?? []).some((address) => sameAddress(address, safeAddress)) : undefined;
	return {
		rawSpaceId: isReady ? query.spaceId : undefined,
		isSafeRoute,
		isSessionPending,
		isSignedIn,
		hasNoAccess: Boolean(isUnauthorized(spaceError)),
		membershipStatus,
		isSafeInSpace
	};
};
/** The {@link getSafeWorkspaceAction} of the current page. */
export const useSafeWorkspaceAction = () => getSafeWorkspaceAction(useSafeWorkspaceState());
/** Opens the current page outside any Workspace, without a new history entry. */
export const useRemoveUrlSpaceId = () => {
	const router = useRouter();
	return useCallback(() => {
		const { spaceId: _removed, ...query } = router.query;
		router.replace({
			pathname: router.pathname,
			query
		}, undefined, { shallow: true });
	}, [router]);
};
/** Opens the current page in the Workspace, without a new history entry. */
export const useAddUrlSpaceId = () => {
	const router = useRouter();
	return useCallback((spaceId) => {
		router.replace({
			pathname: router.pathname,
			query: withSpaceId(router.query, spaceId)
		}, undefined, { shallow: true });
	}, [router]);
};
/**
* On a Safe page, removes a `spaceId` that the signed-in user cannot use: a malformed id, a
* Workspace the user is not an active member of, or a Workspace without this Safe. The page then
* shows the Safe outside any Workspace.
*/
export const useSafeWorkspaceCheck = () => {
	const dispatch = useAppDispatch();
	const state = useSafeWorkspaceState();
	const action = getSafeWorkspaceAction(state);
	const removeUrlSpaceId = useRemoveUrlSpaceId();
	// The router can change before the replace completes; act once per id so the notice shows once
	const removedSpaceId = useRef(undefined);
	const rawSpaceId = String(state.rawSpaceId);
	useEffect(() => {
		if (action !== "remove" && action !== "removeNotMember") {
			removedSpaceId.current = undefined;
			return;
		}
		if (removedSpaceId.current === rawSpaceId) return;
		removedSpaceId.current = rawSpaceId;
		removeUrlSpaceId();
		if (action === "removeNotMember") {
			dispatch(showNotification({
				message: "You are not a member of this Workspace, so the Safe opens outside it.",
				variant: "info",
				groupKey: "safe-workspace-not-member"
			}));
		}
	}, [
		action,
		rawSpaceId,
		removeUrlSpaceId,
		dispatch
	]);
};
