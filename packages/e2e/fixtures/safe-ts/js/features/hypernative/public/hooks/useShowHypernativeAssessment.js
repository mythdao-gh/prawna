import useIsSafeOwner from "../../../../hooks/useIsSafeOwner.js";
import useSafeInfo from "../../../../hooks/useSafeInfo.js";
import { useIsHypernativeEligible } from "./useIsHypernativeEligible.js";
import { useIsHypernativeFeature } from "./useIsHypernativeFeature.js";
import { useIsHypernativeQueueScanFeature } from "./useIsHypernativeQueueScanFeature.js";
/**
* Hook to determine if Hypernative assessment should be shown
*
* @returns Boolean indicating if assessment should be shown
*/
export const useShowHypernativeAssessment = () => {
	const { safe } = useSafeInfo();
	const chainId = safe.chainId;
	const isHypernativeFeatureEnabled = useIsHypernativeFeature();
	const { isHypernativeEligible, loading: hnEligibilityLoading } = useIsHypernativeEligible();
	const isHypernativeQueueScanEnabled = useIsHypernativeQueueScanFeature();
	const isSafeOwner = useIsSafeOwner();
	if (!isHypernativeFeatureEnabled || !isHypernativeQueueScanEnabled || !isHypernativeEligible || hnEligibilityLoading || !chainId || !isSafeOwner) {
		return false;
	}
	return true;
};
