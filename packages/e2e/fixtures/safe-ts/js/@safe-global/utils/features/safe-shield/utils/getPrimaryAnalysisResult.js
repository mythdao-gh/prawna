import { mapVisibleAnalysisResults, SEVERITY_PRIORITY } from "./index.js";
export const getPrimaryAnalysisResult = (data) => {
	if (!data || Object.keys(data).length === 0) {
		return undefined;
	}
	const visibleResults = mapVisibleAnalysisResults(data);
	if (!visibleResults.length) {
		return undefined;
	}
	return visibleResults.reduce((current, result) => {
		if (!current) {
			return result;
		}
		return SEVERITY_PRIORITY[result.severity] < SEVERITY_PRIORITY[current.severity] ? result : current;
	}, undefined);
};
