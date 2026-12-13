import { useMemo } from "../../../../stubs/react.js";
import { FEATURES } from "../../../../@safe-global/utils/utils/chains.js";
import { useSpaceAddressBookState } from "../../public/hooks/useGetSpaceAddressBook.js";
import useAllAddressBooks from "../../../../hooks/useAllAddressBooks.js";
import useChains, { useHasFeature } from "../../../../hooks/useChains.js";
import { useAddressBookRequestsState } from "../../hooks/useGetAddressBookRequests.js";
import { useWorkspaceSigners } from "../../hooks/useWorkspaceSigners.js";
import { toSuggestedContacts } from "./suggestions.js";
export const useSuggestedContacts = () => {
	const { signers, isLoading, isError, refetch } = useWorkspaceSigners();
	const { items } = useSpaceAddressBookState();
	const requests = useAddressBookRequestsState();
	const allLocalBooks = useAllAddressBooks();
	// Without the private address book there are no Pending and Local tabs to hide suggestions behind
	const hasPrivateBook = useHasFeature(FEATURES.PRIVATE_ADDRESS_BOOK) ?? false;
	const { configs } = useChains();
	const pendingRequests = hasPrivateBook ? requests.items : undefined;
	const localBooks = hasPrivateBook ? allLocalBooks : undefined;
	const suggestions = useMemo(() => toSuggestedContacts(signers, items, configs, {
		pendingRequests,
		localBooks
	}), [
		signers,
		items,
		configs,
		pendingRequests,
		localBooks
	]);
	const isRequestsError = hasPrivateBook && requests.isError;
	const reload = () => {
		if (isError) refetch();
		if (isRequestsError) requests.refetch();
	};
	return {
		suggestions,
		isLoading: isLoading || hasPrivateBook && requests.isLoading,
		isError: isError || isRequestsError,
		refetch: reload
	};
};
