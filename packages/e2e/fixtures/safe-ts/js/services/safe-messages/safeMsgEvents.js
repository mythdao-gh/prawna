import { IS_DEV } from "../../config/constants.js";
import EventBus from "../EventBus.js";
export let SafeMsgEvent = /* @__PURE__ */ function(SafeMsgEvent) {
	// Create message
	SafeMsgEvent["PROPOSE"] = "PROPOSE";
	SafeMsgEvent["PROPOSE_FAILED"] = "PROPOSE_FAILED";
	// Confirm message
	SafeMsgEvent["CONFIRM_PROPOSE"] = "CONFIRM_PROPOSE";
	SafeMsgEvent["CONFIRM_PROPOSE_FAILED"] = "CONFIRM_PROPOSE_FAILED";
	// Dispatched after the backend returns a new message signature
	// Used to clear the pending status of a message
	SafeMsgEvent["UPDATED"] = "UPDATED";
	// Final signature prepared
	SafeMsgEvent["SIGNATURE_PREPARED"] = "SIGNATURE_PREPARED";
	return SafeMsgEvent;
}({});
const safeMsgEventBus = new EventBus();
export const safeMsgDispatch = safeMsgEventBus.dispatch.bind(safeMsgEventBus);
export const safeMsgSubscribe = safeMsgEventBus.subscribe.bind(safeMsgEventBus);
if (IS_DEV) {
	Object.values(SafeMsgEvent).forEach((event) => {
		safeMsgSubscribe(event, (detail) => {
			console.info(`Message ${event} event received`, detail);
		});
	});
}
