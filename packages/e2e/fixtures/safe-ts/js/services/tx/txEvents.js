import EventBus from "../EventBus.js";
import { IS_DEV } from "../../config/constants.js";
export let TxEvent = /* @__PURE__ */ function(TxEvent) {
	TxEvent["SIGNED"] = "SIGNED";
	TxEvent["SIGN_FAILED"] = "SIGN_FAILED";
	TxEvent["PROPOSED"] = "PROPOSED";
	TxEvent["PROPOSE_FAILED"] = "PROPOSE_FAILED";
	TxEvent["DELETED"] = "DELETED";
	TxEvent["SIGNATURE_PROPOSED"] = "SIGNATURE_PROPOSED";
	TxEvent["SIGNATURE_PROPOSE_FAILED"] = "SIGNATURE_PROPOSE_FAILED";
	TxEvent["SIGNATURE_INDEXED"] = "SIGNATURE_INDEXED";
	TxEvent["ONCHAIN_SIGNATURE_REQUESTED"] = "ONCHAIN_SIGNATURE_REQUESTED";
	TxEvent["ONCHAIN_SIGNATURE_SUCCESS"] = "ONCHAIN_SIGNATURE_SUCCESS";
	TxEvent["NESTED_SAFE_TX_CREATED"] = "NESTED_SAFE_TX_CREATED";
	TxEvent["EXECUTING"] = "EXECUTING";
	TxEvent["PROCESSING"] = "PROCESSING";
	TxEvent["PROCESSING_MODULE"] = "PROCESSING_MODULE";
	TxEvent["PROCESSED"] = "PROCESSED";
	TxEvent["REVERTED"] = "REVERTED";
	TxEvent["RELAYING"] = "RELAYING";
	TxEvent["FAILED"] = "FAILED";
	TxEvent["SUCCESS"] = "SUCCESS";
	TxEvent["SAFE_APPS_REQUEST"] = "SAFE_APPS_REQUEST";
	TxEvent["BATCH_ADD"] = "BATCH_ADD";
	TxEvent["SPEEDUP_FAILED"] = "SPEEDUP_FAILED";
	return TxEvent;
}({});
const txEventBus = new EventBus();
export const txDispatch = txEventBus.dispatch.bind(txEventBus);
export const txSubscribe = txEventBus.subscribe.bind(txEventBus);
if (IS_DEV) {
	Object.values(TxEvent).forEach((event) => {
		txSubscribe(event, (detail) => {
			console.info(`Transaction ${event} event received`, detail);
		});
	});
}
