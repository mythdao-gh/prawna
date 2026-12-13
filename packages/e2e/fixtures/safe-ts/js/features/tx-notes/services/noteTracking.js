import { MixpanelEventParams, PlanSelectionEntryPoint } from "../../../services/analytics/mixpanel-events.js";
import { trackPlanSelectionStarted } from "../../spaces/public/services/planSelection.js";
export const trackNotesUpgradeClick = (prompt) => trackPlanSelectionStarted({
	[MixpanelEventParams.ENTRY_POINT]: PlanSelectionEntryPoint.UPGRADE_PROMPT,
	...prompt
});
