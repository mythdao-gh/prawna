const STAKE_CATEGORY = "stake";
export const STAKE_EVENTS = {
	OPEN_STAKE: {
		action: "Open stake",
		category: STAKE_CATEGORY
	},
	STAKE_VIEWED: {
		action: "Stake viewed",
		category: STAKE_CATEGORY
	}
};
export let STAKE_LABELS = /* @__PURE__ */ function(STAKE_LABELS) {
	STAKE_LABELS["dashboard"] = "dashboard";
	STAKE_LABELS["sidebar"] = "sidebar";
	STAKE_LABELS["asset"] = "asset";
	return STAKE_LABELS;
}({});
