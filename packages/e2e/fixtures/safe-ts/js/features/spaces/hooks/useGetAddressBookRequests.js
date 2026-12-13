import { useCurrentSpaceId } from "../public/hooks/useCurrentSpaceId.js";
import { useAppSelector } from "../../../store/index.js";
import { isAuthenticated } from "../../../store/authSlice.js";
import { useAddressBookRequestsGetPendingRequestsV1Query } from "../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { SPACE_REFRESH_OPTIONS } from "./refreshOptions.js";
const EMPTY_REQUESTS = [];
/** Pending contact requests plus the query state, so callers can tell "no requests" from "not loaded". */
export const useAddressBookRequestsState = () => {
	const spaceId = useCurrentSpaceId();
	const isUserSignedIn = useAppSelector(isAuthenticated);
	const { currentData: requests, isLoading, isError, refetch } = useAddressBookRequestsGetPendingRequestsV1Query({ spaceId: spaceId ?? "" }, {
		skip: !isUserSignedIn || !spaceId,
		...SPACE_REFRESH_OPTIONS
	});
	return {
		items: requests?.data ?? EMPTY_REQUESTS,
		isLoading,
		isError,
		refetch
	};
};
const useGetAddressBookRequests = () => useAddressBookRequestsState().items;
export default useGetAddressBookRequests;
