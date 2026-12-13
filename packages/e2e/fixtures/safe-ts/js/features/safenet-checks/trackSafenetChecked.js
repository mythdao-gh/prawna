import { checkKey } from "../../@safe-global/store/safenet/safenetCheckSlice.js";
import { MixpanelEventParams, SafenetCheckResult } from "../../services/analytics/mixpanel-events.js";
import { SAFENET_EVENTS } from "../../services/analytics/events/safenet.js";
import { trackEvent } from "../../services/analytics/index.js";
import { toSafenetCheckResult, toSafenetUnavailableReason } from "./safenetCheckResult.js";
import { summariseRejection } from "./summariseRejection.js";
const trackedResults = new Set();
export const trackSafenetChecked = ({ identity, publicStatus, unavailableReason, attestationStatus, events, signerRole, location }) => {
	const result = toSafenetCheckResult(publicStatus, unavailableReason, events);
	if (!result) return;
	const trackedKey = `${checkKey(identity)}:${result}:${signerRole ?? "none"}`;
	if (trackedResults.has(trackedKey)) return;
	trackedResults.add(trackedKey);
	const { rules, flagged, revealed } = summariseRejection(events);
	const failureReason = result === SafenetCheckResult.UNAVAILABLE ? toSafenetUnavailableReason(publicStatus, unavailableReason, attestationStatus) : undefined;
	trackEvent(SAFENET_EVENTS.CHECKED, {
		[MixpanelEventParams.SAFE_TX_HASH]: identity.safeTxHash,
		[MixpanelEventParams.RESULT]: result,
		[MixpanelEventParams.RULES_FLAGGED]: result === SafenetCheckResult.NO_ISSUES ? [] : rules.map(({ id }) => id),
		[MixpanelEventParams.SENTINELS_FLAGGED]: `${flagged} of ${revealed}`,
		[MixpanelEventParams.LOCATION]: location,
		...signerRole && { [MixpanelEventParams.SIGNER_ROLE]: signerRole },
		...failureReason && { [MixpanelEventParams.FAILURE_REASON]: failureReason }
	});
};
