import { useCurrentSpaceId } from "./useCurrentSpaceId.js";
import { useAppSelector } from "../../../../store/index.js";
import { isAuthenticated } from "../../../../store/authSlice.js";
import { useAddressBooksGetAddressBookItemsV1Query } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { SPACE_REFRESH_OPTIONS } from "../../hooks/refreshOptions.js";
const EMPTY_ADDRESS_BOOK = [];
const EMPTY_TAGS = [];
/** The workspace address book, with its query state, so an empty book is distinguishable from an unread one. */
export const useSpaceAddressBookState = () => {
	const spaceId = useCurrentSpaceId();
	const isUserSignedIn = useAppSelector(isAuthenticated);
	const { currentData: addressBook, isLoading, isError, isUninitialized, refetch } = useAddressBooksGetAddressBookItemsV1Query({ spaceId: spaceId ?? "" }, {
		skip: !isUserSignedIn || !spaceId,
		...SPACE_REFRESH_OPTIONS
	});
	return {
		items: addressBook?.data ?? EMPTY_ADDRESS_BOOK,
		tags: addressBook?.tags ?? EMPTY_TAGS,
		isLoading,
		isError,
		isUninitialized,
		refetch
	};
};
const useGetSpaceAddressBook = () => useSpaceAddressBookState().items;
export default useGetSpaceAddressBook;
