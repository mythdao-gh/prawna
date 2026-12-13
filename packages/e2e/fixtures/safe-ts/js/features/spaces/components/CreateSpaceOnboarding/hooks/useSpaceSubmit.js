import { useCallback, useState } from "../../../../../stubs/react.js";
import { useRouter } from "../../../../../stubs/next.js";
import { useSpacesCreateV1Mutation, useSpacesUpdateV1Mutation } from "../../../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { AppRoutes } from "../../../../../config/routes.js";
import { getRtkQueryErrorMessage } from "../../../../../utils/rtkQuery.js";
import { useSafeQueryParam } from "../../../../../hooks/useSafeAddressFromUrl.js";
import { useIsSafeProEnabled } from "../../../../../hooks/useIsSafeProEnabled.js";
import { sanitizeNextUrl } from "../../../../../utils/nextUrl.js";
import { sanitizeName } from "../../../../../@safe-global/utils/validation/names.js";
import { isElevationRequiredError } from "../../../../oidc-auth/public/utils/elevation.js";
const useSpaceSubmit = (handleSubmit, spaceId, isEditMode) => {
	const [error, setError] = useState();
	const [isSubmitting, setIsSubmitting] = useState(false);
	// Under Safe Pro a freshly created Workspace is offered its trial before the wizard moves on.
	const [createdSpaceId, setCreatedSpaceId] = useState();
	const router = useRouter();
	const safe = useSafeQueryParam() || undefined;
	const isSafePro = useIsSafeProEnabled();
	const [createSpaceWithUser] = useSpacesCreateV1Mutation();
	const [updateSpace] = useSpacesUpdateV1Mutation();
	const getSelectSafesQuery = useCallback((targetSpaceId) => {
		const next = sanitizeNextUrl(router.query.next);
		return {
			spaceId: targetSpaceId,
			...safe ? { safe } : {},
			...next ? { next } : {}
		};
	}, [router.query.next, safe]);
	const goToSelectSafes = useCallback((targetSpaceId) => {
		router.push({
			pathname: AppRoutes.welcome.selectSafes,
			query: getSelectSafesQuery(targetSpaceId)
		});
	}, [router, getSelectSafesQuery]);
	const editSpace = async (name) => {
		const response = await updateSpace({
			id: spaceId ?? "",
			updateSpaceDto: { name: sanitizeName(name) }
		});
		if (isElevationRequiredError(response.error)) throw response.error;
		if (response.error) {
			throw new Error(getRtkQueryErrorMessage(response.error));
		}
		goToSelectSafes(spaceId ?? "");
	};
	const createSpace = async (name) => {
		const response = await createSpaceWithUser({ createSpaceDto: { name: sanitizeName(name) } });
		if (response.data) {
			const newSpaceId = response.data.uuid;
			if (isSafePro) {
				setCreatedSpaceId(newSpaceId);
				setIsSubmitting(false);
				// The URL must name the Workspace: the router guard or Back from checkout can reload this step
				void router.replace({
					pathname: router.pathname,
					query: {
						...router.query,
						spaceId: newSpaceId
					}
				}, undefined, { shallow: true });
				return;
			}
			goToSelectSafes(newSpaceId);
		}
		if (response.error) {
			throw new Error(getRtkQueryErrorMessage(response.error));
		}
	};
	const onSubmit = handleSubmit(async (data) => {
		// The Workspace exists and waits on its trial offer; submitting again would create a second one.
		if (createdSpaceId) return;
		setError(undefined);
		try {
			setIsSubmitting(true);
			if (isEditMode && spaceId) {
				await editSpace(data.name);
			} else {
				await createSpace(data.name);
			}
		} catch (error) {
			setIsSubmitting(false);
			if (isElevationRequiredError(error)) return;
			const errorMessage = error instanceof Error ? error.message : `Failed ${isEditMode ? "updating" : "creating"} the Workspace. Please try again.`;
			setError(errorMessage);
		}
	});
	return {
		error,
		isSubmitting,
		onSubmit,
		createdSpaceId,
		goToSelectSafes
	};
};
export default useSpaceSubmit;
