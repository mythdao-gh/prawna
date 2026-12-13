import local from "../services/local-storage/local.js";
export const getPreloadedState = (sliceNames) => {
	return sliceNames.reduce((preloadedState, sliceName) => {
		const sliceState = local.getItem(sliceName);
		if (sliceState) {
			preloadedState[sliceName] = sliceState;
		}
		return preloadedState;
	}, {});
};
export const persistState = (sliceNames) => {
	return (store) => (next) => (action) => {
		const result = next(action);
		if (typeof action === "object" && action !== null && "type" in action) {
			// No need to persist broadcasted actions because they are persisted in another tab
			if ("_isBroadcasted" in action && action._isBroadcasted) return result;
			const sliceType = action.type.split("/")[0];
			const name = sliceNames.find((slice) => slice === sliceType);
			if (name) {
				const state = store.getState();
				const sliceState = state[name];
				if (sliceState) {
					local.setItem(name, sliceState);
				} else {
					local.removeItem(name);
				}
			}
		}
		return result;
	};
};
