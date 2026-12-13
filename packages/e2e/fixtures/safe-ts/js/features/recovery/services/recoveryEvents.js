import EventBus from "../../../services/EventBus.js";
import { IS_DEV } from "../../../config/constants.js";
export let RecoveryEvent = /* @__PURE__ */ function(RecoveryEvent) {
	RecoveryEvent["PROCESSING_BY_SMART_CONTRACT_WALLET"] = "PROCESSING_BY_SMART_CONTRACT_WALLET";
	RecoveryEvent["PROCESSING"] = "PROCESSING";
	RecoveryEvent["PROCESSED"] = "PROCESSED";
	RecoveryEvent["SUCCESS"] = "SUCCESS";
	RecoveryEvent["FAILED"] = "FAILED";
	RecoveryEvent["REVERTED"] = "REVERTED";
	return RecoveryEvent;
}({});
export let RecoveryTxType = /* @__PURE__ */ function(RecoveryTxType) {
	RecoveryTxType["PROPOSAL"] = "PROPOSAL";
	RecoveryTxType["EXECUTION"] = "EXECUTION";
	RecoveryTxType["SKIP_EXPIRED"] = "SKIP_EXPIRED";
	return RecoveryTxType;
}({});
const recoveryEventBus = new EventBus();
export const recoveryDispatch = recoveryEventBus.dispatch.bind(recoveryEventBus);
export const recoverySubscribe = recoveryEventBus.subscribe.bind(recoveryEventBus);
if (IS_DEV) {
	Object.values(RecoveryEvent).forEach((event) => {
		recoverySubscribe(event, (detail) => {
			console.info(`Recovery ${event} event received`, detail);
		});
	});
}
