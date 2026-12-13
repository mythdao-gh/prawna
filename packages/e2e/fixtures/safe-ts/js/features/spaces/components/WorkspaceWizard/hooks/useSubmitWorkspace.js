import { useCallback, useRef, useState } from "../../../../../stubs/react.js";
import { useRouter } from "../../../../../stubs/next.js";
import { useSpacesCreateSetupV1Mutation, useSpacesUpdateSetupV1Mutation } from "../../../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { AppRoutes } from "../../../../../config/routes.js";
import { useAppDispatch } from "../../../../../store/index.js";
import { clearWorkspaceDraft } from "../../../public/store/workspaceDraftSlice.js";
import { isElevationRequiredError } from "../../../../oidc-auth/public/utils/elevation.js";
import { getRtkQueryErrorMessage } from "../../../../../utils/rtkQuery.js";
import { navigateTo } from "../../../../../utils/navigation.js";
import { getWizardReturnUrl } from "../../../hooks/billing/returnUrl.js";
import { toSetupRequest } from "../setupRequest.js";
import { createdSpaceIdOf } from "../createdSpaceId.js";
import { useWorkspaceDraft } from "./useWorkspaceDraft.js";
const isNotFound = (error) => "status" in error && error.status === 404;
/** Creates the Workspace with its pending setup, or replaces that setup after a cancelled checkout, then leaves for Stripe. */
export const useSubmitWorkspace = (returnPathname) => {
	const router = useRouter();
	const dispatch = useAppDispatch();
	const { draft, update } = useWorkspaceDraft();
	const [createSetup] = useSpacesCreateSetupV1Mutation();
	const [updateSetup] = useSpacesUpdateSetupV1Mutation();
	const [error, setError] = useState();
	const [isSubmitting, setIsSubmitting] = useState(false);
	// A second call before the first returns would create a second Workspace.
	const inFlight = useRef(false);
	const submit = useCallback(async (lastChanges = {}) => {
		if (inFlight.current) return;
		inFlight.current = true;
		setError(undefined);
		setIsSubmitting(true);
		update(lastChanges);
		const finalDraft = {
			...draft,
			...lastChanges
		};
		const existingId = finalDraft.createdSpaceId;
		const createSpaceSetupDto = toSetupRequest(finalDraft, getWizardReturnUrl(returnPathname, existingId));
		const result = existingId ? await updateSetup({
			id: existingId,
			createSpaceSetupDto
		}) : await createSetup({ createSpaceSetupDto });
		inFlight.current = false;
		if (result.error) {
			setIsSubmitting(false);
			if (isElevationRequiredError(result.error)) return;
			if (existingId && isNotFound(result.error)) {
				update({ createdSpaceId: null });
				setError("This Workspace no longer exists. Submit again to create a new one.");
				return;
			}
			const createdId = createdSpaceIdOf(result.error);
			if (createdId) update({ createdSpaceId: createdId });
			setError(getRtkQueryErrorMessage(result.error) || "We couldn’t create the Workspace. Please try again.");
			return;
		}
		const { spaceId, checkoutUrl } = result.data;
		if (checkoutUrl) {
			// Saved before leaving: the return page finds the Workspace through the draft.
			update({ createdSpaceId: spaceId });
			navigateTo(checkoutUrl);
			return;
		}
		dispatch(clearWorkspaceDraft());
		void router.push({
			pathname: AppRoutes.spaces.index,
			query: { spaceId }
		});
	}, [
		draft,
		returnPathname,
		createSetup,
		updateSetup,
		update,
		dispatch,
		router
	]);
	return {
		submit,
		error,
		isSubmitting
	};
};
