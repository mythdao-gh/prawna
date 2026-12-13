import { useSpacesGetOneV1Query } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { useAppSelector } from "../../../../store/index.js";
import { isAuthenticated } from "../../../../store/authSlice.js";
import { getWorkspaceAddressBookLabel, WORKSPACE_ADDRESS_BOOK_FALLBACK_LABEL } from "../../../../utils/addressBookNotifications.js";
import { useCurrentSpaceId } from "./useCurrentSpaceId.js";
export const useWorkspaceAddressBookLabel = () => {
	const spaceId = useCurrentSpaceId();
	const isSignedIn = useAppSelector(isAuthenticated);
	const { currentData: space } = useSpacesGetOneV1Query({ id: spaceId ?? "" }, { skip: !isSignedIn || !spaceId });
	return space?.name ? getWorkspaceAddressBookLabel(space.name) : WORKSPACE_ADDRESS_BOOK_FALLBACK_LABEL;
};
