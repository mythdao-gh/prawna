import EventBus from "../../../../services/EventBus.js";
export let SafeCreationEvent = /* @__PURE__ */ function(SafeCreationEvent) {
	SafeCreationEvent["AWAITING_EXECUTION"] = "AWAITING_EXECUTION";
	SafeCreationEvent["PROCESSING"] = "PROCESSING";
	SafeCreationEvent["RELAYING"] = "RELAYING";
	SafeCreationEvent["SUCCESS"] = "SUCCESS";
	SafeCreationEvent["FAILED"] = "FAILED";
	SafeCreationEvent["REVERTED"] = "REVERTED";
	SafeCreationEvent["INDEXED"] = "INDEXED";
	return SafeCreationEvent;
}({});
const SafeCreationEventBus = new EventBus();
export const safeCreationDispatch = SafeCreationEventBus.dispatch.bind(SafeCreationEventBus);
export const safeCreationSubscribe = SafeCreationEventBus.subscribe.bind(SafeCreationEventBus);
// Log all events
Object.values(SafeCreationEvent).forEach((event) => {
	safeCreationSubscribe(event, (detail) => {
		console.info(`[Safe creation]: ${event}`, detail);
	});
});
