import { useState } from "../../../../../stubs/react.js";
import { useRouter } from "../../../../../stubs/next.js";
import { useSpaceSafesCreateV1Mutation } from "../../../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { cgwApi as entitlementsApi } from "../../../../../@safe-global/store/gateway/AUTO_GENERATED/entitlements.js";
import useSafeInfo from "../../../../../hooks/useSafeInfo.js";
import { useCurrentChain } from "../../../../../hooks/useChains.js";
import { useAppDispatch } from "../../../../../store/index.js";
import { showNotification } from "../../../../../store/notificationsSlice.js";
import { getRtkQueryErrorMessage } from "../../../../../utils/rtkQuery.js";
import { Errors, logError } from "../../../../../services/exceptions/index.js";
import { isElevationRequiredError } from "../../../../oidc-auth/public/utils/elevation.js";
import { withSpaceId } from "../../../../../hooks/useUrlSpaceId.js";
import { useSafeLinkQuery } from "../../../../../hooks/useSafeLinkQuery.js";
import { getQuotaExceededError } from "../../../../../@safe-global/utils/services/quotaErrors.js";
/** Adds the current Safe to a Workspace, then opens the Safe in that Workspace. */
export const useAddSafeToSpace = () => {
	const router = useRouter();
	const safeLinkQuery = useSafeLinkQuery();
	const { safe } = useSafeInfo();
	const chain = useCurrentChain();
	const dispatch = useAppDispatch();
	const [addSafeToSpace] = useSpaceSafesCreateV1Mutation();
	const [loadingSpaceId, setLoadingSpaceId] = useState(null);
	const showFailure = (detail, variant = "error") => dispatch(showNotification({
		message: `Failed to add Safe to Workspace. ${detail}`,
		variant,
		groupKey: "add-safe-to-workspace-error"
	}));
	const handleAddError = (error) => {
		if (!getQuotaExceededError(error)) {
			showFailure(getRtkQueryErrorMessage(error));
			return;
		}
		// Refreshes the meters of every Workspace, so the Workspace selector also sees the spent seats
		dispatch(entitlementsApi.util.invalidateTags(["entitlements"]));
		showFailure(getRtkQueryErrorMessage(error), "warning");
	};
	const handleAdded = (spaceId, added, spaceQuery) => {
		dispatch(showNotification({
			message: "Successfully added Safe to Workspace.",
			variant: "success",
			groupKey: "add-safe-to-workspace-success"
		}));
		void router.replace({
			pathname: router.pathname,
			query: spaceQuery
		}, undefined, { shallow: true });
	};
	const requestAdd = async (spaceId, toAdd, spaceQuery) => {
		const result = await addSafeToSpace({
			spaceId,
			createSpaceSafesDto: { safes: [toAdd] }
		});
		if (isElevationRequiredError(result.error)) return "cancelled";
		if (result.error) {
			handleAddError(result.error);
			return "failed";
		}
		handleAdded(spaceId, toAdd, spaceQuery);
		return "added";
	};
	const addToSpace = async (spaceId) => {
		if (!chain?.chainId || !safe.address.value) return false;
		const toAdd = {
			chainId: chain.chainId,
			address: safe.address.value
		};
		// The Safe comes from safeLinkQuery: router.query is still empty if the user clicks before the router is ready
		const { spaceId: _replaced, ...query } = {
			...router.query,
			...safeLinkQuery
		};
		const spaceQuery = withSpaceId(query, spaceId);
		setLoadingSpaceId(spaceId);
		const outcome = await requestAdd(spaceId, toAdd, spaceQuery).catch((error) => {
			logError(Errors._651, error);
			showFailure(error instanceof Error ? error.message : "");
			return "failed";
		});
		setLoadingSpaceId(null);
		return outcome === "added";
	};
	return {
		addToSpace,
		loadingSpaceId
	};
};
