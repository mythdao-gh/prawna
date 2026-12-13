const BC_NAME = "SAFE__store-updates";
const tabId = Math.random().toString(32).slice(2);
let broadcast;
export const broadcastState = (sliceNames) => {
	return () => (next) => (action) => {
		const result = next(action);
		// Broadcast actions that aren't being already broadcasted
		if (typeof action === "object" && action !== null) {
			const actionObj = action;
			if (!actionObj._isBroadcasted && actionObj.type) {
				const sliceType = actionObj.type.split("/")[0];
				if (sliceNames.includes(sliceType)) {
					broadcast?.postMessage({
						action,
						tabId
					});
				}
			}
		}
		return result;
	};
};
export const listenToBroadcast = (store) => {
	broadcast?.close();
	broadcast = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(BC_NAME) : undefined;
	broadcast?.addEventListener("message", ({ data }) => {
		if (data.tabId !== tabId) {
			store.dispatch({
				...data.action,
				_isBroadcasted: true
			});
		}
	});
};
