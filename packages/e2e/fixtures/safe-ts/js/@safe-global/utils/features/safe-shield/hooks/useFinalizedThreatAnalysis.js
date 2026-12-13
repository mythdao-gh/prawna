import { useMemo } from "../../../../../stubs/react.js";
import { useGuardCheck } from "./useGuardCheck.js";
import { dedupeAnalysisResults, pruneOkResults } from "../utils/index.js";
/**
* Augments a threat-analysis result with a client-side `setGuard` interface check, merging any
* invalid-guard finding into the THREAT group. THREAT and CUSTOM_CHECKS are then cleaned: duplicates
* are removed and OK entries are dropped when other severity levels exist.
*
* @param threat - The threat-analysis result to augment
* @param params - Guard-check inputs (transaction, Safe address/version, read-only provider)
*/
export function useFinalizedThreatAnalysis(threat, { safeTx, safeAddress, safeVersion, web3ReadOnly }) {
	const [guardResults, , guardLoading] = useGuardCheck({
		safeTx,
		safeAddress,
		safeVersion,
		web3ReadOnly
	});
	const [threatData, threatError, threatLoading = false] = threat ?? [
		undefined,
		undefined,
		false
	];
	const merged = useMemo(() => {
		const threat = guardResults?.length ? [...guardResults, ...threatData?.THREAT ?? []] : threatData?.THREAT;
		if (!threatData && !threat) return undefined;
		const clean = (items) => pruneOkResults(dedupeAnalysisResults(items));
		return {
			...threatData,
			...threat && { THREAT: clean(threat) },
			...threatData?.CUSTOM_CHECKS && { CUSTOM_CHECKS: clean(threatData.CUSTOM_CHECKS) }
		};
	}, [threatData, guardResults]);
	return [
		merged,
		threatError,
		threatLoading || guardLoading
	];
}
