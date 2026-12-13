import { useCurrentSpaceId } from "../public/hooks/useCurrentSpaceId.js";
import { useAppSelector } from "../../../store/index.js";
import { isAuthenticated } from "../../../store/authSlice.js";
import { useSpaceAuditGetAuditLogActorsV1Query } from "../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
const useGetSpaceAuditLogActors = () => {
	const spaceId = useCurrentSpaceId();
	const isUserSignedIn = useAppSelector(isAuthenticated);
	const { currentData: actors } = useSpaceAuditGetAuditLogActorsV1Query({ spaceId: spaceId ?? "" }, { skip: !isUserSignedIn || !spaceId });
	return actors || [];
};
export default useGetSpaceAuditLogActors;
