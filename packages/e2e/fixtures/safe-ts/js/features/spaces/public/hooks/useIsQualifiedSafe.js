import { useCurrentSpaceId } from "./useCurrentSpaceId.js";
import { useAppSelector } from "../../../../store/index.js";
import { isAuthenticated } from "../../../../store/authSlice.js";
import { useSpaceSafesGetV1Query, useSpacesGetOneV1Query } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { useSafeAddressFromUrl } from "../../../../hooks/useSafeAddressFromUrl.js";
import useChainId from "../../../../hooks/useChainId.js";
import { AppRoutes } from "../../../../config/routes.js";
import { useMemo } from "../../../../stubs/react.js";
import { useRouter } from "../../../../stubs/next.js";
/**
* Returns true if specific conditions apply such that
* content can be displayed outside of space routes
*/
const useIsQualifiedSafe = () => {
	const { pathname } = useRouter();
	const spaceId = useCurrentSpaceId();
	const isUserSignedIn = useAppSelector(isAuthenticated);
	const { currentData: space } = useSpacesGetOneV1Query({ id: spaceId ?? "" }, { skip: !isUserSignedIn || !spaceId });
	const { currentData: safes } = useSpaceSafesGetV1Query({ spaceId: spaceId ?? "" }, { skip: !isUserSignedIn || !spaceId });
	const safeAddress = useSafeAddressFromUrl();
	const chainId = useChainId();
	const isSpaceRoute = pathname.startsWith(AppRoutes.spaces.index) || pathname.startsWith(AppRoutes.welcome.spaces);
	const isSafePartOfSpace = useMemo(() => safes && Object.entries(safes.safes).some((safe) => safe[0] === chainId && safe[1].includes(safeAddress)), [
		chainId,
		safeAddress,
		safes
	]);
	return isUserSignedIn && !!spaceId && !isSpaceRoute && !!space && !!isSafePartOfSpace;
};
export default useIsQualifiedSafe;
