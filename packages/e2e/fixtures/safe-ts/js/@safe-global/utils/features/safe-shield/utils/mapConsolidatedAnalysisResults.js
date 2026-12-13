import { CommonSharedStatus, ContractStatus, StatusGroup } from "../types/index.js";
import { MULTI_RESULT_DESCRIPTION } from "../constants.js";
import { getPrimaryResult, sortBySeverity } from "./analysisUtils.js";
/** A failed activity lookup wins a severity tie over low activity, so it is never hidden by address order. */
const getPrimaryGroupResult = (group, results) => {
	if (group !== StatusGroup.RECIPIENT_ACTIVITY) {
		return getPrimaryResult(results);
	}
	const failedFirst = [...results].sort((a, b) => Number(b.type === CommonSharedStatus.FAILED) - Number(a.type === CommonSharedStatus.FAILED));
	return getPrimaryResult(failedFirst);
};
/**
* Consolidates multiple address analysis results by grouping them by status type
* Generates appropriate multi-recipient descriptions for each group
*/
export const mapConsolidatedAnalysisResults = (addressesResultsMap, addressResults) => {
	const results = [];
	const addresses = Object.keys(addressesResultsMap);
	/**
	* Consolidates the address results by grouping them by status type
	* and returns a map of consolidated results by group
	*/
	const consolidatedResults = addressResults.reduce((acc, currentAddressResults, currentAddressResultIndex) => {
		for (const [group, groupResults] of Object.entries(currentAddressResults)) {
			if (!Array.isArray(groupResults)) continue;
			const primaryGroupResult = getPrimaryResult(groupResults || []);
			if (primaryGroupResult) {
				acc[group] = {
					...acc[group] || {},
					[primaryGroupResult.type]: [...acc[group]?.[primaryGroupResult.type] || [], {
						...primaryGroupResult,
						addresses: [addresses[currentAddressResultIndex]]
					}]
				};
			}
		}
		return acc;
	}, {});
	for (const [group, groupResults] of Object.entries(consolidatedResults)) {
		const currentGroupResults = [];
		for (const [type, typeResults] of Object.entries(groupResults)) {
			const numResults = typeResults.length;
			if (numResults > 0) {
				const formatPluralDescription = MULTI_RESULT_DESCRIPTION[type] || (() => typeResults[0].description);
				let addresses;
				// For UNOFFICIAL_FALLBACK_HANDLER, use fallback handler addresses instead of contract addresses
				if (type === ContractStatus.UNOFFICIAL_FALLBACK_HANDLER) {
					addresses = typeResults.map((result) => "fallbackHandler" in result ? result.fallbackHandler : undefined).filter((fh) => fh !== undefined).map((fh) => ({
						address: fh.address,
						name: fh.name,
						logoUrl: fh.logoUrl
					}));
				} else {
					addresses = typeResults.flatMap((result) => result.addresses).filter((addresses) => addresses !== undefined).map((addresses) => {
						const result = addressesResultsMap[addresses];
						return {
							address: addresses,
							name: result?.name,
							logoUrl: result?.logoUrl
						};
					});
				}
				currentGroupResults.push({
					severity: typeResults[0].severity,
					title: typeResults[0].title,
					type,
					description: formatPluralDescription(numResults, addressResults.length),
					addresses
				});
			}
		}
		const primaryGroupResult = getPrimaryGroupResult(group, currentGroupResults);
		if (primaryGroupResult) {
			results.push(primaryGroupResult);
		}
	}
	return sortBySeverity(results.filter(Boolean));
};
