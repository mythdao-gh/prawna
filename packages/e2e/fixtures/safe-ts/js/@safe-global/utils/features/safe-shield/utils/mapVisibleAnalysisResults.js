import { ThreatStatus, StatusGroup } from "../types/index.js";
import { getPrimaryResult, sortBySeverity } from "./analysisUtils.js";
import { mapConsolidatedAnalysisResults } from "./mapConsolidatedAnalysisResults.js";
/**
* Maps address analysis results to visible analysis results for display, sorted by severity
* For single addresses, returns primary results from each group
* For multiple addresses, consolidates results by status type and generates appropriate descriptions
* Results are sorted by severity: CRITICAL > WARN > INFO > OK
*/
// Metadata fields to exclude when extracting analysis result groups
// - name, logoUrl: present in ContractAnalysisResults entries (per-address metadata)
// - request_id: present in ThreatAnalysisResults (from Blockaid API x-request-id header)
// - BALANCE_CHANGE: present in ThreatAnalysisResults (handled separately, not a status group)
const METADATA_KEYS = [
	"name",
	"logoUrl",
	"request_id",
	"BALANCE_CHANGE"
];
export const mapVisibleAnalysisResults = (addressesResultsMap, expandedGroups = []) => {
	// Filter out metadata fields that should not be treated as analysis result groups
	const addressResults = Object.entries(addressesResultsMap).filter(([key]) => !METADATA_KEYS.includes(key)).map(([, value]) => value);
	if (addressResults.length === 1) {
		const results = [];
		for (const [groupKey, groupResults] of Object.entries(addressResults[0])) {
			if (!Array.isArray(groupResults)) continue;
			if (expandedGroups.includes(groupKey)) {
				results.push(...sortBySeverity(groupResults));
				continue;
			}
			const primaryGroupResult = getPrimaryResult(groupResults);
			if (primaryGroupResult) {
				results.push(primaryGroupResult);
			}
		}
		return sortBySeverity(results.filter(Boolean));
	}
	// ADDRESS_POISONING is per-address (each look-alike has its own entered/anchor pair), so keep the
	// poisoning results individual and consolidate only the other groups.
	const poisoningResults = [];
	const otherGroupsPerAddress = [];
	for (const groups of addressResults) {
		const poisoning = groups[StatusGroup.ADDRESS_POISONING];
		if (poisoning) {
			poisoningResults.push(...poisoning);
		}
		const otherGroups = { ...groups };
		delete otherGroups[StatusGroup.ADDRESS_POISONING];
		otherGroupsPerAddress.push(otherGroups);
	}
	const consolidatedOtherGroups = mapConsolidatedAnalysisResults(addressesResultsMap, otherGroupsPerAddress);
	return sortBySeverity([...poisoningResults, ...consolidatedOtherGroups]);
};
export const isAddressChange = (result) => {
	return result.type === ThreatStatus.MASTERCOPY_CHANGE;
};
export const isThreatAnalysisResult = (result) => {
	if (typeof result === "object" && result !== null && "severity" in result && "type" in result && "title" in result && "description" in result) {
		return true;
	}
	return false;
};
