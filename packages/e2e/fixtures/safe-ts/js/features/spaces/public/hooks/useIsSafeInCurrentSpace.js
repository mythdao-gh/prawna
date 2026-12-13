import { useSpaceSafesGetV1Query } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
import { useAppSelector } from "../../../../store/index.js";
import { isAuthenticated } from "../../../../store/authSlice.js";
import { useCurrentSpaceId } from "./useCurrentSpaceId.js";
import { SPACE_REFRESH_OPTIONS } from "../../hooks/refreshOptions.js";
/** True when the Safe on this chain is in the Workspace of the URL; false outside a Workspace or while it loads. */
export const useIsSafeInCurrentSpace = (chainId, safeAddress) => {
	const spaceId = useCurrentSpaceId();
	const isSignedIn = useAppSelector(isAuthenticated);
	const { currentData: spaceSafes } = useSpaceSafesGetV1Query({ spaceId: spaceId ?? "" }, {
		skip: !isSignedIn || !spaceId,
		...SPACE_REFRESH_OPTIONS
	});
	const chainSafes = spaceSafes?.safes[chainId] ?? [];
	return chainSafes.some((address) => sameAddress(address, safeAddress));
};
