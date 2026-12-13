import { useContext, useMemo } from "../../../../stubs/react.js";
import { calculateSafeTransactionHash } from "../../../../stubs/@safe-global__protocol-kit.js";
import useSafeInfo from "../../../../hooks/useSafeInfo.js";
import { SafeTxContext } from "../../../../@safe-global/views/components/tx-flow/SafeTxContext.js";
import { hnSecurityReportBtnConfig } from "../../../../@safe-global/views/features/hypernative/components/HnSecurityReportBtn/config.js";
import { buildSecurityReportUrl } from "../../utils/buildSecurityReportUrl.js";
/**
* Build the Hypernative security report URL for the SafeShield panel.
* Computes safeTxHash from the SafeTransaction in SafeTxContext.
* Returns null when no transaction is available or the hash cannot be computed.
*/
export const useSafeShieldAssessmentUrl = () => {
	const { safeTx } = useContext(SafeTxContext);
	const { safeAddress, safe } = useSafeInfo();
	return useMemo(() => {
		if (!safeTx?.data || !safe.version) return null;
		try {
			const safeTxHash = calculateSafeTransactionHash(safeAddress, safeTx.data, safe.version, BigInt(safe.chainId));
			return buildSecurityReportUrl(hnSecurityReportBtnConfig.baseUrl, safe.chainId, safeAddress, safeTxHash);
		} catch {
			return null;
		}
	}, [
		safeTx,
		safeAddress,
		safe.chainId,
		safe.version
	]);
};
