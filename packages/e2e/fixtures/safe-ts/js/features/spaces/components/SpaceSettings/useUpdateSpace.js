import { useState } from "../../../../stubs/react.js";
import { useAppDispatch } from "../../../../store/index.js";
import { showNotification } from "../../../../store/notificationsSlice.js";
import { useSpacesUpdateV1Mutation } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { getRtkQueryErrorMessage } from "../../../../utils/rtkQuery.js";
import { sanitizeName } from "../../../../@safe-global/utils/validation/names.js";
import { trackEvent } from "../../../../services/analytics/index.js";
import { SPACE_EVENTS } from "../../../../services/analytics/events/spaces.js";
import { MixpanelEventParams } from "../../../../services/analytics/mixpanel-events.js";
import { isElevationRequiredError } from "../../../oidc-auth/public/utils/elevation.js";
export const useUpdateSpace = (space, onSuccess) => {
	const [error, setError] = useState();
	const dispatch = useAppDispatch();
	const [updateSpace] = useSpacesUpdateV1Mutation();
	const handleUpdate = async (data) => {
		setError(undefined);
		if (!space) {
			return;
		}
		try {
			await updateSpace({
				id: space.uuid,
				updateSpaceDto: { name: sanitizeName(data.name) }
			}).unwrap();
			trackEvent(SPACE_EVENTS.WORKSPACE_UPDATED, { [MixpanelEventParams.SOURCE]: "name" });
			dispatch(showNotification({
				variant: "success",
				message: "Updated Workspace name",
				groupKey: "space-update-name"
			}));
			onSuccess?.();
		} catch (e) {
			if (isElevationRequiredError(e)) return;
			console.error(e);
			setError(getRtkQueryErrorMessage(e));
		}
	};
	return {
		handleUpdate,
		error
	};
};
