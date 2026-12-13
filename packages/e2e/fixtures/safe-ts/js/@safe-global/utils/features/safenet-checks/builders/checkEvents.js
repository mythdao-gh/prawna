import { buildArbitrationTimedOutLog, buildCommittedLog, buildDisputeResolvedLog, buildDisputeTriggeredLog, buildNewRequestLog, buildOracleAttestedLog, buildOracleProposedLog, buildOracleResultLog, buildRevealedLog } from "./rawLogs.js";
import { decodeLogs } from "../utils/decodeLogs.js";
/**
* `NormalizedCheckEvent` factories for status-machine and merge tests, DERIVED
* from the `rawLogs` builders: each base shape is a real raw log pushed through
* the real decoder, so these can never drift from what `decodeLogs` actually
* produces. Overrides express test intent on top.
*/
const decodeOne = (log) => {
	const [event] = decodeLogs([log]);
	if (!event) throw new Error("checkEvents builder produced a log the decoder rejects");
	return event;
};
export const proposedEvent = (over = {}) => ({
	...decodeOne(buildOracleProposedLog()),
	...over
});
export const attestedEvent = (over = {}) => ({
	...decodeOne(buildOracleAttestedLog()),
	...over
});
export const requestCreatedEvent = (over = {}) => ({
	...decodeOne(buildNewRequestLog()),
	...over
});
export const sentinelCommittedEvent = (over = {}) => ({
	...decodeOne(buildCommittedLog()),
	...over
});
export const sentinelRevealedEvent = (over = {}) => ({
	...decodeOne(buildRevealedLog()),
	...over
});
export const oracleResultEvent = (over = {}) => ({
	...decodeOne(buildOracleResultLog()),
	...over
});
export const disputeResolvedEvent = (over = {}) => ({
	...decodeOne(buildDisputeResolvedLog()),
	...over
});
export const disputeTriggeredEvent = (over = {}) => ({
	...decodeOne(buildDisputeTriggeredLog()),
	...over
});
export const arbitrationTimedOutEvent = (over = {}) => ({
	...decodeOne(buildArbitrationTimedOutLog()),
	...over
});
