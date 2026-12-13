import { EventType } from "../types.js";
export let TX_TYPES = /* @__PURE__ */ function(TX_TYPES) {
	// Settings
	TX_TYPES["owner_add"] = "owner_add";
	TX_TYPES["owner_remove"] = "owner_remove";
	TX_TYPES["owner_swap"] = "owner_swap";
	TX_TYPES["owner_threshold_change"] = "owner_threshold_change";
	// Module txs
	TX_TYPES["guard_remove"] = "guard_remove";
	TX_TYPES["module_remove"] = "module_remove";
	// Transfers
	TX_TYPES["transfer_token"] = "transfer_token";
	TX_TYPES["batch_transfer_token"] = "batch_transfer_token";
	TX_TYPES["transfer_nft"] = "transfer_nft";
	// Other
	TX_TYPES["batch"] = "batch";
	TX_TYPES["rejection"] = "rejection";
	TX_TYPES["typed_message"] = "typed_message";
	TX_TYPES["nested_safe"] = "nested_safe";
	TX_TYPES["walletconnect"] = "walletconnect";
	TX_TYPES["custom"] = "custom";
	TX_TYPES["native_bridge"] = "native_bridge";
	TX_TYPES["native_swap"] = "native_swap";
	TX_TYPES["native_earn"] = "native_earn";
	TX_TYPES["native_swap_lifi"] = "native_swap_lifi";
	TX_TYPES["bulk_execute"] = "bulk_execute";
	// Counterfactual
	TX_TYPES["activate_without_tx"] = "activate_without_tx";
	TX_TYPES["activate_with_tx"] = "activate_with_tx";
	return TX_TYPES;
}({});
const TX_CATEGORY = "transactions";
export const TX_EVENTS = {
	CREATE: {
		event: EventType.TX_CREATED,
		action: "Create transaction",
		category: TX_CATEGORY
	},
	CREATE_VIA_ROLE: {
		event: EventType.TX_CREATED,
		action: "Create via role",
		category: TX_CATEGORY
	},
	CREATE_VIA_SPENDING_LIMTI: {
		event: EventType.TX_CREATED,
		action: "Create via spending limit",
		category: TX_CATEGORY
	},
	CREATE_VIA_PROPOSER: {
		event: EventType.TX_CREATED,
		action: "Create via proposer",
		category: TX_CATEGORY
	},
	CONFIRM: {
		event: EventType.TX_CONFIRMED,
		action: "Confirm transaction",
		category: TX_CATEGORY
	},
	EXECUTE: {
		event: EventType.TX_EXECUTED,
		action: "Execute transaction",
		category: TX_CATEGORY
	},
	SPEED_UP: {
		event: EventType.TX_EXECUTED,
		action: "Speed up transaction",
		category: TX_CATEGORY
	},
	EXECUTE_VIA_SPENDING_LIMIT: {
		event: EventType.TX_EXECUTED,
		action: "Execute via spending limit",
		category: TX_CATEGORY
	},
	EXECUTE_VIA_ROLE: {
		event: EventType.TX_EXECUTED,
		action: "Execute via role",
		category: TX_CATEGORY
	},
	CREATE_VIA_PARENT: {
		event: EventType.TX_CREATED,
		action: "Create via parent",
		category: TX_CATEGORY
	},
	CONFIRM_VIA_PARENT: {
		event: EventType.TX_CREATED,
		action: "Confirm via parent",
		category: TX_CATEGORY
	},
	EXECUTE_VIA_PARENT: {
		event: EventType.TX_CREATED,
		action: "Execute via parent",
		category: TX_CATEGORY
	},
	CONFIRM_IN_PARENT: {
		event: EventType.TX_CONFIRMED,
		action: "Confirm in parent",
		category: TX_CATEGORY
	},
	EXECUTE_IN_PARENT: {
		event: EventType.TX_EXECUTED,
		action: "Execute in parent",
		category: TX_CATEGORY
	}
};
