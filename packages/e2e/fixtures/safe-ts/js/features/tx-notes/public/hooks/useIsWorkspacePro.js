import { FEATURES } from "../../../../@safe-global/utils/utils/chains.js";
import { useHasFeature } from "../../../../hooks/useChains.js";
import { useCurrentSpaceId } from "../../../spaces/public/hooks/useCurrentSpaceId.js";
import { useSpaceFeatureGrant } from "../../../spaces/public/hooks/useSpaceFeatureGrant.js";
import { WORKSPACE_NOTES_ENTITLEMENT } from "../../constants.js";
/** Whether the open Safe's Workspace is on a plan with notes; undefined with notes off, where no plan can be read, or while unknown */
export const useIsWorkspacePro = () => {
	const isEnabled = useHasFeature(FEATURES.WORKSPACE_NOTES) === true;
	const spaceId = useCurrentSpaceId();
	const { isGranted, hasBillingSpace } = useSpaceFeatureGrant(isEnabled ? spaceId : null, WORKSPACE_NOTES_ENTITLEMENT);
	return hasBillingSpace ? isGranted : undefined;
};
