import { useSpaceSafesGetV1Query } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
import { useAppSelector } from "../../../../store/index.js";
import { isAuthenticated } from "../../../../store/authSlice.js";
import { SPACE_REFRESH_OPTIONS } from "../../hooks/refreshOptions.js";
import { useCurrentSpaceId } from "./useCurrentSpaceId.js";
import { useIsAdmin } from "./useSpaceMembers.js";
export const useAddressBookWriteScope = (address, chainIds) => {
	const isAdmin = useIsAdmin();
	const spaceId = useCurrentSpaceId();
	const isUserSignedIn = useAppSelector(isAuthenticated);
	const hasSpaceToCheck = isUserSignedIn && !!spaceId;
	// Row components call this once per rendered Safe, so read the space query directly instead of
	// useSpaceSafes(), whose grouping and sorting would run per row just to answer a membership check.
	const { currentData } = useSpaceSafesGetV1Query({ spaceId: spaceId ?? "" }, {
		skip: !hasSpaceToCheck,
		...SPACE_REFRESH_OPTIONS
	});
	// One rename, one name, one book: if the workspace holds this Safe on any of the target chains, the
	// name is workspace-owned for the whole group. Splitting per chain would leave half the rename in the
	// local book, which workspace pages filter out on read.
	const isWorkspaceSafe = !!address && chainIds.some((chainId) => currentData?.safes[chainId]?.some((safeAddress) => sameAddress(safeAddress, address)));
	// Until the safes land we cannot tell whether the workspace owns this address, and guessing "no"
	// would briefly offer a member a rename that writes to the wrong book. Withhold it instead.
	const isMembershipUnknown = hasSpaceToCheck && currentData === undefined;
	return {
		scope: isAdmin && isWorkspaceSafe ? "workspace" : "local",
		canRename: isMembershipUnknown ? false : !isWorkspaceSafe || isAdmin
	};
};
