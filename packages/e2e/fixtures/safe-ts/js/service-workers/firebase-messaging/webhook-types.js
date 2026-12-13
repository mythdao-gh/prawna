export let WebhookType = /* @__PURE__ */ function(WebhookType) {
	WebhookType["EXECUTED_MULTISIG_TRANSACTION"] = "EXECUTED_MULTISIG_TRANSACTION";
	WebhookType["INCOMING_ETHER"] = "INCOMING_ETHER";
	WebhookType["INCOMING_TOKEN"] = "INCOMING_TOKEN";
	WebhookType["MODULE_TRANSACTION"] = "MODULE_TRANSACTION";
	WebhookType["CONFIRMATION_REQUEST"] = "CONFIRMATION_REQUEST";
	WebhookType["SAFE_CREATED"] = "SAFE_CREATED";
	// Disabled on the Transaction Service
	WebhookType["_PENDING_MULTISIG_TRANSACTION"] = "PENDING_MULTISIG_TRANSACTION";
	WebhookType["_NEW_CONFIRMATION"] = "NEW_CONFIRMATION";
	WebhookType["_OUTGOING_ETHER"] = "OUTGOING_ETHER";
	WebhookType["_OUTGOING_TOKEN"] = "OUTGOING_TOKEN";
	return WebhookType;
}({});
export const isWebhookEvent = (data) => {
	return Object.values(WebhookType).some((type) => type === data?.type);
};
