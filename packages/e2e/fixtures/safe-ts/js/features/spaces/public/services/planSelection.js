import { trackEvent } from "../../../../services/analytics/index.js";
import { SAFE_PRO_EVENTS } from "../../../../services/analytics/events/safe-pro.js";
import { MixpanelEventParams, PlanSelectionEntryPoint } from "../../../../services/analytics/mixpanel-events.js";
let pendingEntry;
/** For clicks that navigate to the Plans page: the page picks the entry props up when it renders. */
export const trackPlanSelectionStarted = (props) => {
	trackEvent(SAFE_PRO_EVENTS.PLAN_SELECTION_STARTED, props);
	pendingEntry = props;
};
/** The entry that led here, consumed once; a Plans page opened without one was reached directly and starts the flow itself. */
export const takePlansEntry = () => {
	const entry = pendingEntry;
	pendingEntry = undefined;
	if (entry) return entry;
	const direct = { [MixpanelEventParams.ENTRY_POINT]: PlanSelectionEntryPoint.DIRECT };
	trackEvent(SAFE_PRO_EVENTS.PLAN_SELECTION_STARTED, direct);
	return direct;
};
export const _resetPlansEntry = () => {
	pendingEntry = undefined;
};
