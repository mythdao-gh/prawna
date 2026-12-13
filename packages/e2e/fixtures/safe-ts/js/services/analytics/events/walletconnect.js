import { EventType } from "../types.js";
const WALLETCONNECT_CATEGORY = "walletconnect";
export const WALLETCONNECT_EVENTS = {
	CONNECTED: {
		action: "WC connected",
		category: WALLETCONNECT_CATEGORY,
		event: EventType.META
	},
	POPUP_OPENED: {
		action: "WC popup",
		category: WALLETCONNECT_CATEGORY
	},
	DISCONNECT_CLICK: {
		action: "WC disconnect click",
		category: WALLETCONNECT_CATEGORY
	},
	APPROVE_CLICK: {
		action: "WC approve click",
		category: WALLETCONNECT_CATEGORY
	},
	REJECT_CLICK: {
		action: "WC reject click",
		category: WALLETCONNECT_CATEGORY
	},
	PASTE_CLICK: {
		action: "WC paste click",
		category: WALLETCONNECT_CATEGORY
	},
	HINTS_SHOW: {
		action: "WC show hints",
		category: WALLETCONNECT_CATEGORY
	},
	HINTS_HIDE: {
		action: "WC hide hints",
		category: WALLETCONNECT_CATEGORY
	},
	HINTS_EXPAND: {
		action: "WC expand hints",
		category: WALLETCONNECT_CATEGORY
	},
	SHOW_RISK: {
		action: "WC show risk",
		category: WALLETCONNECT_CATEGORY,
		event: EventType.META
	},
	ACCEPT_RISK: {
		action: "WC accept risk",
		category: WALLETCONNECT_CATEGORY
	},
	UNSUPPORTED_CHAIN: {
		action: "WC unsupported chain",
		category: WALLETCONNECT_CATEGORY,
		event: EventType.META
	},
	SHOW_ERROR: {
		action: "WC show error",
		category: WALLETCONNECT_CATEGORY,
		event: EventType.META
	},
	REQUEST: {
		action: "WC request",
		category: WALLETCONNECT_CATEGORY,
		event: EventType.META
	},
	SAFE_APP_SUGGESTED: {
		action: "WC Safe App suggested",
		category: WALLETCONNECT_CATEGORY,
		event: EventType.META
	},
	SAFE_APP_SUGGESTION_RESULT: {
		action: "WC Safe App suggestion result",
		category: WALLETCONNECT_CATEGORY,
		event: EventType.META
	}
};
export let WcSafeAppSuggestionResult = /* @__PURE__ */ function(WcSafeAppSuggestionResult) {
	WcSafeAppSuggestionResult["OPENED_SAFE_APP"] = "Opened Safe App";
	WcSafeAppSuggestionResult["OPENED_REMEMBERED_SAFE_APP"] = "Opened remembered Safe App";
	WcSafeAppSuggestionResult["CONTINUED_WITH_WALLETCONNECT"] = "Continued with WalletConnect";
	WcSafeAppSuggestionResult["BROWSED_STORE"] = "Browsed Safe App Store";
	WcSafeAppSuggestionResult["DISMISSED"] = "Dismissed";
	return WcSafeAppSuggestionResult;
}({});
