import { useMemo } from "../../../stubs/react.js";
import useSafeInfo from "../../../hooks/useSafeInfo.js";
import { hnSecurityReportBtnConfig } from "../../../@safe-global/views/features/hypernative/components/HnSecurityReportBtn/config.js";
import { buildSecurityReportUrl } from "../utils/buildSecurityReportUrl.js";
/**
* Hook to build the Hypernative security assessment URL for a transaction
* @param safeTxHash - The transaction hash
* @returns The complete security report URL
*/
export const useAssessmentUrl = (safeTxHash) => {
	const { safeAddress, safe } = useSafeInfo();
	const chainId = safe.chainId;
	return useMemo(() => buildSecurityReportUrl(hnSecurityReportBtnConfig.baseUrl, chainId, safeAddress, safeTxHash), [
		chainId,
		safeAddress,
		safeTxHash
	]);
};
