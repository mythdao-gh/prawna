import { getGrade } from "../../data/securityScoring.js";
import { SCANNER_TIMEOUT_MS, SEVERITY_RANK } from "../constants.js";
export const scanKey = (address, chainId) => `${address.toLowerCase()}:${chainId}`;
/**
* Wraps a scanner promise with a timeout. If the scanner doesn't resolve within
* SCANNER_TIMEOUT_MS, the returned promise rejects with "Scanner timed out".
* Protects the scan queue from hanging on a slow/unresponsive scanner.
*/
export const withScannerTimeout = (promise) => Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error("Scanner timed out")), SCANNER_TIMEOUT_MS))]);
export const formatTimestamp = (ts) => {
	if (!ts) return "—";
	const now = Date.now();
	const diff = now - ts;
	if (diff < 6e4) return "Just now";
	if (diff < 36e5) return `${Math.floor(diff / 6e4)}m ago`;
	if (diff < 864e5) return `${Math.floor(diff / 36e5)}h ago`;
	return new Date(ts).toLocaleDateString();
};
export const computeSummary = (results) => {
	const entries = Object.values(results);
	const applicable = entries.filter((r) => r.status !== "not_applicable" && r.status !== "inconclusive");
	if (applicable.length === 0) return null;
	const passing = applicable.filter((r) => r.status === "clear").length;
	const hasCriticalIssue = applicable.some((r) => r.severity === "Critical");
	const clearRatio = passing / applicable.length;
	return {
		passing,
		applicableCount: applicable.length,
		grade: getGrade(clearRatio),
		hasCriticalIssue
	};
};
export const severityRank = (severity) => SEVERITY_RANK[severity];
export const getSafeGrade = (results) => {
	let hasIssue = false;
	let hasPartial = false;
	for (const result of Object.values(results)) {
		if (result.status === "not_applicable" || result.status === "inconclusive") continue;
		if (result.severity === "Critical") return "critical";
		if (result.status === "issue") hasIssue = true;
		if (result.status === "partial") hasPartial = true;
	}
	if (hasIssue) return "at_risk";
	if (hasPartial) return "needs_attention";
	return "passing";
};
