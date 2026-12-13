import { useMemo } from "../../../../../../../stubs/react.js";
import { useSecurityServices } from "../../../../../../security/public/hooks/useSecurityServices.js";
/**
* Computes the score and score band for the drawer's per-Safe gauge from raw scan
* results. Keeps the math + feature-handle plumbing out of the view component so the
* card is a pure render of the viewmodel.
*/
export const usePanelHeader = (results, isComplete) => {
	const security = useSecurityServices();
	const summary = useMemo(() => security ? security.computeSummary(results) : null, [results, security]);
	if (!security || !isComplete && !summary) return { status: "loading" };
	if (!summary) return { status: "empty" };
	const clearRatio = summary.applicableCount > 0 ? summary.passing / summary.applicableCount : 0;
	const score = Math.round(clearRatio * 100);
	const band = security.getScoreBand(score, summary.hasCriticalIssue);
	return {
		status: "ready",
		score,
		band
	};
};
