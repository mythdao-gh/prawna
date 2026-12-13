import { useMemo } from "../../../../../stubs/react.js";
import { Severity } from "../types/index.js";
import { getPrimaryAnalysisResult } from "../utils/getPrimaryAnalysisResult.js";
import { normalizeThreatData, SEVERITY_PRIORITY } from "../utils/index.js";
export const useHighlightedSeverity = (recipientResults, contractResults, threatResults, hasSimulationError) => {
	const normalizedThreatData = useMemo(() => normalizeThreatData([
		threatResults,
		undefined,
		false
	]), [threatResults]);
	const recipientPrimaryResult = useMemo(() => getPrimaryAnalysisResult(recipientResults), [recipientResults]);
	const contractPrimaryResult = useMemo(() => getPrimaryAnalysisResult(contractResults), [contractResults]);
	const threatPrimaryResult = useMemo(() => getPrimaryAnalysisResult(normalizedThreatData), [normalizedThreatData]);
	const highlightedSeverity = useMemo(() => {
		const severities = [
			recipientPrimaryResult?.severity,
			contractPrimaryResult?.severity,
			threatPrimaryResult?.severity,
			hasSimulationError ? Severity.WARN : undefined
		].filter(Boolean);
		if (!severities.length) {
			return undefined;
		}
		return severities.reduce((current, severity) => {
			if (!current) {
				return severity;
			}
			return SEVERITY_PRIORITY[severity] < SEVERITY_PRIORITY[current] ? severity : current;
		}, undefined);
	}, [
		recipientPrimaryResult,
		contractPrimaryResult,
		hasSimulationError,
		threatPrimaryResult
	]);
	return highlightedSeverity;
};
