import { useCurrentSpaceId } from "../public/hooks/useCurrentSpaceId.js";
import { useAppSelector } from "../../../store/index.js";
import { isAuthenticated } from "../../../store/authSlice.js";
import { useSpaceAuditGetAuditLogV1Query } from "../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
const useGetSpaceAuditLog = (args = {}) => {
	const spaceId = useCurrentSpaceId();
	const isUserSignedIn = useAppSelector(isAuthenticated);
	return useSpaceAuditGetAuditLogV1Query({
		spaceId: spaceId ?? "",
		cursor: args.cursor,
		actorUserId: args.actorUserId,
		createdAtGte: args.createdAtGte,
		createdAtLte: args.createdAtLte,
		sortDirection: args.sortDirection
	}, { skip: !isUserSignedIn || !spaceId });
};
export default useGetSpaceAuditLog;
