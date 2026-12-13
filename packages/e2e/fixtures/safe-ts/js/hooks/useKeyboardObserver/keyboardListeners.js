export let KeyboardAction = /* @__PURE__ */ function(KeyboardAction) {
	KeyboardAction["GLOBAL_SEARCH"] = "GLOBAL_SEARCH";
	return KeyboardAction;
}({});
const globalSearchListener = (event) => {
	if ((event.metaKey || event.ctrlKey) && event.key === "k") {
		return KeyboardAction.GLOBAL_SEARCH;
	}
};
export const listeners = [globalSearchListener];
