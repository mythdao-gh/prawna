import { SAFE_GRADE_RANK, SEVERITY_RANK } from "../../../../../security/public/constants.js";
import { AppRoutes } from "../../../../../../config/routes.js";
import { buildSafeHref } from "../../../../utils/safeHref.js";
import { DASH } from "../../../../../../@safe-global/views/features.js";
/** Inverse of `SEVERITY_RANK` — rank index → SecurityGrade. Single source of truth for ordering. */
const SEVERITY_BY_RANK = Object.entries(SEVERITY_RANK).sort(([, a], [, b]) => a - b).map(([grade]) => grade);
/**
* Build the link target for a Safe's name in the Security Hub: that Safe's security settings page.
* Routing here (rather than /home) means browser-back from the settings page returns to the
* Workspace Security Hub. Returns undefined when the chain has no known short name, so the name
* renders as plain text instead of a broken link.
*/
export const buildSafeSecurityHref = (chainShortNames, address, chainId, spaceId) => buildSafeHref(AppRoutes.settings.security, chainShortNames[chainId], address, spaceId);
/** Link target for the Status cell's Update link: that Safe's Settings → Setup, where the version upgrade lives. */
export const buildSafeUpdateHref = (chainShortNames, address, chainId, spaceId) => buildSafeHref(AppRoutes.settings.setup, chainShortNames[chainId], address, spaceId);
export const hasUpgradeAvailable = (results) => !!results?.["contract_version"]?.upgradeAvailable;
/**
* Total non-passing applicable checks for a single Safe's scan results — the same
* count the panel header uses (`applicableCount − passing`), so the column and panel
* reconcile by construction. Excludes `not_applicable` and `inconclusive` checks.
*/
export const getNonPassingCount = (results) => {
	if (!results) return 0;
	let count = 0;
	for (const result of Object.values(results)) {
		if (result.status === "not_applicable" || result.status === "inconclusive") continue;
		if (result.status !== "clear") count++;
	}
	return count;
};
/** Sum non-passing checks across all of a multichain Safe's chain entries. */
export const getAggregateNonPassingCount = (safe, scanResults, scanKey) => {
	let total = 0;
	for (const chain of safe.chainEntries) {
		total += getNonPassingCount(scanResults[scanKey(safe.address, chain.chainId)]);
	}
	return total;
};
/**
* Format a fiat total into a compact dollar string ($1.2K / $3.4M).
* A zero balance renders as `$0` (not a dash) so users can distinguish
* "known empty" from "unknown / not loaded".
*/
export const formatBalance = (fiatTotal) => {
	if (fiatTotal === undefined || fiatTotal === null) return DASH;
	const trimmedFiatTotal = fiatTotal.trim();
	if (trimmedFiatTotal === "") return DASH;
	const value = Number(trimmedFiatTotal);
	if (!Number.isFinite(value)) return DASH;
	if (value >= 1e6) return `$${(value / 1e6).toFixed(1)}M`;
	if (value >= 1e3) return `$${(value / 1e3).toFixed(1)}K`;
	return `$${value.toFixed(0)}`;
};
/**
* Aggregate the per-chain summaries of a multichain Safe into a single
* GradeSummary used for the collapsed parent row's Score cell.
*/
export const getAggregateSummary = (safe, scanResults, utils) => {
	let totalPassing = 0;
	let totalApplicable = 0;
	let worstGradeRank = 4;
	let hasCriticalIssue = false;
	let hasAny = false;
	for (const chain of safe.chainEntries) {
		const key = utils.scanKey(safe.address, chain.chainId);
		const results = scanResults[key];
		if (!results) continue;
		const summary = utils.computeSummary(results);
		if (!summary) continue;
		hasAny = true;
		totalPassing += summary.passing;
		totalApplicable += summary.applicableCount;
		if (summary.hasCriticalIssue) hasCriticalIssue = true;
		const rank = utils.severityRank(summary.grade);
		if (rank < worstGradeRank) worstGradeRank = rank;
	}
	if (!hasAny) return null;
	return {
		passing: totalPassing,
		applicableCount: totalApplicable,
		grade: SEVERITY_BY_RANK[worstGradeRank] ?? "Low",
		hasCriticalIssue
	};
};
/**
* Worst SafeGrade across a multichain Safe's chain entries. Used for the collapsed
* parent row's Status cell so it reflects the most severe chain (matching the badge
* counting semantics in WorkspaceHealthCard).
*/
export const getAggregateSafeGrade = (safe, scanResults, scanKey, getSafeGrade) => {
	let worstRank = SAFE_GRADE_RANK.passing + 1;
	let worstGrade = null;
	for (const chain of safe.chainEntries) {
		const key = scanKey(safe.address, chain.chainId);
		const results = scanResults[key];
		if (!results) continue;
		const grade = getSafeGrade(results);
		const rank = SAFE_GRADE_RANK[grade];
		if (rank < worstRank) {
			worstRank = rank;
			worstGrade = grade;
		}
	}
	return worstGrade;
};
/**
* Any chain in a multichain Safe reporting a non-clear/non-N-A `multichain_setup`
* result triggers the warning badge on the collapsed parent row.
*/
export const hasMultichainWarning = (safe, scanResults, scanKey) => {
	for (const chain of safe.chainEntries) {
		const key = scanKey(safe.address, chain.chainId);
		const results = scanResults[key];
		if (!results) continue;
		const multichainResult = results["multichain_setup"];
		if (multichainResult && multichainResult.status !== "clear" && multichainResult.status !== "not_applicable") {
			return true;
		}
	}
	return false;
};
/** True when any of the multichain Safe's chains is currently being scanned. */
export const isAnyChainScanning = (safe, scanningKeys, scanKey) => {
	if (!scanningKeys) return false;
	return safe.chainEntries.some((c) => scanningKeys.has(scanKey(safe.address, c.chainId)));
};
