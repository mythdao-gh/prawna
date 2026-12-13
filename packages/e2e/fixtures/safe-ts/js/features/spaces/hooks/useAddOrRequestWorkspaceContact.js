import { useCallback } from "../../../stubs/react.js";
import { useAddressBookRequestsCreateRequestV1Mutation } from "../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { sameAddress } from "../../../@safe-global/utils/utils/addresses.js";
import { sanitizeName } from "../../../@safe-global/utils/validation/names.js";
import { trackEvent } from "../../../services/analytics/index.js";
import { SPACE_EVENTS } from "../../../services/analytics/events/spaces.js";
import { MixpanelEventParams } from "../../../services/analytics/mixpanel-events.js";
import { useAppDispatch } from "../../../store/index.js";
import { showNotification } from "../../../store/notificationsSlice.js";
import { getRtkQueryErrorMessage } from "../../../utils/rtkQuery.js";
import { WORKSPACE_CONFIRMATION_HIDE_MS } from "../constants.js";
import { useCurrentSpaceId } from "../public/hooks/useCurrentSpaceId.js";
import { useSpaceAddressBookState } from "../public/hooks/useGetSpaceAddressBook.js";
import { useIsAdmin, useIsInvited } from "../public/hooks/useSpaceMembers.js";
import { useUpsertWorkspaceSafeNames } from "../public/hooks/useUpsertWorkspaceSafeName.js";
const CONFIRMATIONS = {
	added: {
		event: SPACE_EVENTS.ADDRESS_BOOK_ENTRY_CREATED,
		variant: "success",
		groupKey: "add-to-workspace-success",
		message: "Contact added to Workspace address book"
	},
	requested: {
		event: SPACE_EVENTS.ADDRESS_REQUEST_SENT,
		variant: "info",
		groupKey: "request-to-add-success",
		message: "This contact will be added to the Workspace address book on admin approval"
	},
	pending: {
		variant: "info",
		groupKey: "request-to-add-pending",
		message: "A request to add this contact to the Workspace address book is already pending admin approval"
	}
};
/**
* Adds a contact to the Workspace address book for admins and requests it for members.
*/
export const useAddOrRequestWorkspaceContact = ({ source, location } = {}) => {
	const spaceId = useCurrentSpaceId();
	const isAdmin = useIsAdmin();
	const isInvited = useIsInvited();
	const { items } = useSpaceAddressBookState();
	const upsertWorkspaceNames = useUpsertWorkspaceSafeNames();
	const [createRequest] = useAddressBookRequestsCreateRequestV1Mutation();
	const dispatch = useAppDispatch();
	const submit = useCallback(async (spaceId, contact) => {
		if (isAdmin) {
			const { error } = await upsertWorkspaceNames([contact]);
			return error ? {
				result: "failed",
				error
			} : { result: "added" };
		}
		const { error } = await createRequest({
			spaceId,
			createAddressBookRequestDto: contact
		});
		if (!error) return { result: "requested" };
		if ("status" in error && error.status === 409) return { result: "pending" };
		return {
			result: "failed",
			error: getRtkQueryErrorMessage(error)
		};
	}, [
		isAdmin,
		upsertWorkspaceNames,
		createRequest
	]);
	return useCallback(async ({ address, name: rawName, chainIds }) => {
		const name = sanitizeName(rawName);
		const shared = items.find((item) => sameAddress(item.address, address));
		const isShared = shared?.name === name && chainIds.every((chainId) => shared.chainIds.includes(chainId));
		if (!name || !spaceId || isInvited || isShared) return "skipped";
		const { result, error } = await submit(spaceId, {
			address,
			name,
			chainIds
		});
		const confirmation = CONFIRMATIONS[result];
		if (confirmation) {
			const { event, ...notification } = confirmation;
			if (event) {
				const params = {
					...source && { [MixpanelEventParams.SOURCE]: source },
					...location && { [MixpanelEventParams.LOCATION]: location }
				};
				if (Object.keys(params).length) trackEvent(event, params);
				else trackEvent(event);
			}
			dispatch(showNotification({
				...notification,
				autoHideDuration: WORKSPACE_CONFIRMATION_HIDE_MS
			}));
		}
		if (error) dispatch(showNotification({
			variant: "error",
			groupKey: "workspace-contact-error",
			message: error
		}));
		return result;
	}, [
		items,
		spaceId,
		isInvited,
		submit,
		source,
		location,
		dispatch
	]);
};
