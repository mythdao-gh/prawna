import { useAppSelector } from "../../../store/index.js";
import { isAuthenticated } from "../../../store/authSlice.js";
import { useCurrentSpaceId } from "../../../features/spaces/public/hooks/useCurrentSpaceId.js";
import { useSpacesGetOneV1Query } from "../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
const useWorkspaceName = () => {
	const spaceId = useCurrentSpaceId();
	const isUserSignedIn = useAppSelector(isAuthenticated);
	const { currentData: space } = useSpacesGetOneV1Query({ id: spaceId ?? "" }, { skip: !isUserSignedIn || !spaceId });
	return space?.name;
};
export default useWorkspaceName;
